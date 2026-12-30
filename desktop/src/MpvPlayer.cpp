#include "MpvPlayer.h"
#include "SystemMedia.h"

#include <QEvent>
#include <QMetaObject>
#include <QUrl>
#include <mpv/client.h>

#include <algorithm>
#include <clocale>
#include <cmath>
#include <utility>
#include <vector>

namespace {

QVariant toVariant(const mpv_node &node)
{
    switch (node.format) {
    case MPV_FORMAT_STRING:
        return QString::fromUtf8(node.u.string);
    case MPV_FORMAT_FLAG:
        return node.u.flag != 0;
    case MPV_FORMAT_INT64:
        return QVariant::fromValue<qint64>(node.u.int64);
    case MPV_FORMAT_DOUBLE:
        return node.u.double_;
    case MPV_FORMAT_NODE_ARRAY: {
        QVariantList list;
        for (int i = 0; i < node.u.list->num; ++i)
            list.append(toVariant(node.u.list->values[i]));
        return list;
    }
    case MPV_FORMAT_NODE_MAP: {
        QVariantMap map;
        for (int i = 0; i < node.u.list->num; ++i)
            map.insert(QString::fromUtf8(node.u.list->keys[i]), toVariant(node.u.list->values[i]));
        return map;
    }
    default:
        return {};
    }
}

QVariant readProperty(mpv_handle *mpv, const char *name)
{
    mpv_node node;
    if (mpv_get_property(mpv, name, MPV_FORMAT_NODE, &node) < 0)
        return {};
    QVariant value = toVariant(node);
    mpv_free_node_contents(&node);
    return value;
}

bool isWebUrl(const QString &url)
{
    const QUrl parsed(url);
    return parsed.isValid()
           && (parsed.scheme() == QLatin1String("http") || parsed.scheme() == QLatin1String("https"));
}

// mpv only starts while numbers are written the C way ("1.5"); on macOS and Linux Qt has switched
// the C library to the user's language by then.
mpv_handle *createMpv()
{
    std::setlocale(LC_NUMERIC, "C");
    return mpv_create();
}

QString endReason(mpv_end_file_reason reason)
{
    switch (reason) {
    case MPV_END_FILE_REASON_EOF:
        return QStringLiteral("eof");
    case MPV_END_FILE_REASON_STOP:
        return QStringLiteral("stop");
    case MPV_END_FILE_REASON_QUIT:
        return QStringLiteral("quit");
    case MPV_END_FILE_REASON_ERROR:
        return QStringLiteral("error");
    case MPV_END_FILE_REASON_REDIRECT:
        return QStringLiteral("redirect");
    }
    return QStringLiteral("unknown");
}

// What the web app mirrors (src/player/mpv-media.ts). The end comes before the pause it causes,
// so the page sees "ended" first, as with <video>.
const char *const observedProperties[] = {
    "time-pos", "duration", "eof-reached", "pause",      "paused-for-cache",
    "volume",   "mute",     "speed",       "track-list", "demuxer-cache-time",
};

} // namespace

MpvPlayer::MpvPlayer(QObject *parent)
    : QObject(parent), m_mpv(createMpv(), mpv_terminate_destroy), m_media(new SystemMedia(this))
{
    connect(m_media, &SystemMedia::action, this, &MpvPlayer::mediaAction);
    mpv_handle *mpv = m_mpv.get();
    if (!mpv)
        qFatal("Jellymorph: mpv could not be created");

    // Only the app controls mpv: no configuration files, scripts, key bindings or on-screen
    // controls. keep-open stays on the last frame at the end, as <video> does.
    // video-timing-offset 0: mpv hands over each frame at its display time instead of 50 ms
    // early, so drawing never has to wait for it (MpvVideo.cpp).
    const std::pair<const char *, const char *> options[] = {
        {"video-timing-offset", "0"},
        {"vo", "libmpv"},       {"hwdec", "auto-safe"},     {"keep-open", "yes"},
        {"idle", "yes"},        {"pause", "yes"},           {"config", "no"},
        {"load-scripts", "no"}, {"ytdl", "no"},             {"osc", "no"},
        {"sub-auto", "no"},     {"input-default-bindings", "no"},
        {"audio-file-auto", "no"},                          {"input-vo-keyboard", "no"},
        {"volume-max", "100"},  {"audio-client-name", "Jellymorph"},
    };
    for (const auto &[name, value] : options)
        mpv_set_option_string(mpv, name, value);
    // For bug reports: JELLYMORPH_MPV_LOG=<file> keeps mpv's own log.
    if (const QByteArray log = qEnvironmentVariable("JELLYMORPH_MPV_LOG").toUtf8(); !log.isEmpty())
        mpv_set_option_string(mpv, "log-file", log.constData());
    if (mpv_initialize(mpv) < 0)
        qFatal("Jellymorph: mpv could not be initialized");

    for (const char *name : observedProperties)
        mpv_observe_property(mpv, 0, name, MPV_FORMAT_NODE);
    mpv_set_wakeup_callback(
        mpv,
        [](void *context) {
            QMetaObject::invokeMethod(static_cast<MpvPlayer *>(context), &MpvPlayer::processEvents,
                                      Qt::QueuedConnection);
        },
        this);
}

MpvPlayer::~MpvPlayer()
{
    // The picture may still hold the handle for a moment; no more events for this object.
    mpv_set_wakeup_callback(m_mpv.get(), nullptr, nullptr);
}

bool MpvPlayer::event(QEvent *event)
{
    // QWebChannel offers the page every public slot, deleteLater too; the window owns the player.
    if (event->type() == QEvent::DeferredDelete)
        return true;
    return QObject::event(event);
}

void MpvPlayer::processEvents()
{
    mpv_handle *mpv = m_mpv.get();
    for (;;) {
        const mpv_event *event = mpv_wait_event(mpv, 0);
        switch (event->event_id) {
        case MPV_EVENT_NONE:
        case MPV_EVENT_SHUTDOWN:
            return;
        case MPV_EVENT_PROPERTY_CHANGE: {
            const auto *property = static_cast<const mpv_event_property *>(event->data);
            const QString name = QString::fromUtf8(property->name);
            const QVariant value = property->format == MPV_FORMAT_NODE
                                       ? toVariant(*static_cast<const mpv_node *>(property->data))
                                       : QVariant();
            // The position changes with every frame and the cache constantly: a few updates a
            // second are enough for the timeline.
            if (name == QLatin1String("time-pos") && value.isValid()) {
                const double time = value.toDouble();
                if (std::floor(time * 4) == std::floor(m_lastTime * 4))
                    continue;
                m_lastTime = time;
            } else if (name == QLatin1String("demuxer-cache-time") && value.isValid()) {
                const double time = value.toDouble();
                if (std::floor(time) == std::floor(m_lastCacheTime))
                    continue;
                m_lastCacheTime = time;
            }
            if (name == QLatin1String("pause"))
                m_media->setPaused(value.toBool());
            emit propertyChanged(name, value);
            break;
        }
        case MPV_EVENT_FILE_LOADED:
            emit playerEvent(QStringLiteral("file-loaded"),
                             {{QStringLiteral("duration"), readProperty(mpv, "duration")},
                              {QStringLiteral("trackList"), readProperty(mpv, "track-list")}});
            break;
        case MPV_EVENT_END_FILE: {
            const auto *end = static_cast<const mpv_event_end_file *>(event->data);
            QVariantMap data{{QStringLiteral("reason"), endReason(end->reason)}};
            if (end->reason == MPV_END_FILE_REASON_ERROR) {
                data.insert(QStringLiteral("code"), end->error);
                data.insert(QStringLiteral("error"), QString::fromUtf8(mpv_error_string(end->error)));
            }
            emit playerEvent(QStringLiteral("end-file"), data);
            break;
        }
        case MPV_EVENT_PLAYBACK_RESTART:
            emit playerEvent(QStringLiteral("playback-restart"), {});
            break;
        default:
            break;
        }
    }
}

void MpvPlayer::command(std::initializer_list<QByteArray> args)
{
    std::vector<const char *> argv;
    for (const QByteArray &arg : args)
        argv.push_back(arg.constData());
    argv.push_back(nullptr);
    mpv_command_async(m_mpv.get(), 0, argv.data());
}

void MpvPlayer::setFlag(const char *name, bool value)
{
    int flag = value ? 1 : 0;
    mpv_set_property(m_mpv.get(), name, MPV_FORMAT_FLAG, &flag);
}

void MpvPlayer::setDouble(const char *name, double value)
{
    mpv_set_property(m_mpv.get(), name, MPV_FORMAT_DOUBLE, &value);
}

void MpvPlayer::setString(const char *name, const QByteArray &value)
{
    mpv_set_property_string(m_mpv.get(), name, value.constData());
}

void MpvPlayer::load(const QString &url, double startSeconds)
{
    if (!isWebUrl(url)) {
        qWarning("Jellymorph: mpv only loads http and https addresses");
        return;
    }
    setFlag("pause", true);
    // "start" applies to every following file, so it is set on each load.
    setString("start", startSeconds > 0 ? QByteArray::number(startSeconds, 'f', 3)
                                        : QByteArrayLiteral("none"));
    m_lastTime = -1;
    m_lastCacheTime = -1;
    command({QByteArrayLiteral("loadfile"), url.toUtf8(), QByteArrayLiteral("replace")});
}

void MpvPlayer::stop()
{
    command({QByteArrayLiteral("stop")});
}

void MpvPlayer::setPaused(bool paused)
{
    setFlag("pause", paused);
}

void MpvPlayer::seek(double seconds)
{
    command({QByteArrayLiteral("seek"), QByteArray::number(std::max(0.0, seconds), 'f', 3),
             QByteArrayLiteral("absolute")});
}

void MpvPlayer::setVolume(double volume)
{
    setDouble("volume", std::clamp(volume, 0.0, 100.0));
}

void MpvPlayer::setMuted(bool muted)
{
    setFlag("mute", muted);
}

void MpvPlayer::setSpeed(double speed)
{
    setDouble("speed", std::clamp(speed, 0.25, 4.0));
}

void MpvPlayer::setAudioTrack(int id)
{
    setString("aid", id > 0 ? QByteArray::number(id) : QByteArrayLiteral("no"));
}

void MpvPlayer::setSubtitleTrack(int id)
{
    setString("sid", id > 0 ? QByteArray::number(id) : QByteArrayLiteral("no"));
}

void MpvPlayer::addSubtitle(const QString &url, const QString &title, const QString &language)
{
    if (!isWebUrl(url))
        return;
    command({QByteArrayLiteral("sub-add"), url.toUtf8(), QByteArrayLiteral("select"), title.toUtf8(),
             language.toUtf8()});
}

void MpvPlayer::setMediaInfo(const QString &title, const QString &subtitle, const QString &artwork, bool canGoNext)
{
    m_media->setTitle(title, subtitle, isWebUrl(artwork) ? QUrl(artwork) : QUrl(), canGoNext);
}
