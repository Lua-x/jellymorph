#include "SystemMedia.h"

#include <QCoreApplication>
#include <QDBusAbstractAdaptor>
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusObjectPath>
#include <QGuiApplication>
#include <QWindow>

// MPRIS (specifications.freedesktop.org/mpris-spec): the desktop's media keys and media widgets
// talk to players on the session bus.

namespace {

const QString objectPath = QStringLiteral("/org/mpris/MediaPlayer2");
const QString playerInterface = QStringLiteral("org.mpris.MediaPlayer2.Player");

/** Tells the desktop which player properties changed. */
void announce(const QVariantMap &changed)
{
    QDBusMessage message = QDBusMessage::createSignal(objectPath, QStringLiteral("org.freedesktop.DBus.Properties"),
                                                      QStringLiteral("PropertiesChanged"));
    message << playerInterface << changed << QStringList();
    QDBusConnection::sessionBus().send(message);
}

struct State
{
    QString title;
    QString subtitle;
    QUrl artwork;
    bool canGoNext = false;
    bool paused = true;
};

/** org.mpris.MediaPlayer2: the app itself. */
class RootAdaptor : public QDBusAbstractAdaptor
{
    Q_OBJECT
    Q_CLASSINFO("D-Bus Interface", "org.mpris.MediaPlayer2")
    Q_PROPERTY(bool CanQuit READ no)
    Q_PROPERTY(bool CanRaise READ yes)
    Q_PROPERTY(bool HasTrackList READ no)
    Q_PROPERTY(QString Identity READ identity)
    Q_PROPERTY(QString DesktopEntry READ desktopEntry)
    Q_PROPERTY(QStringList SupportedUriSchemes READ none)
    Q_PROPERTY(QStringList SupportedMimeTypes READ none)

public:
    explicit RootAdaptor(QObject *parent) : QDBusAbstractAdaptor(parent) {}

    bool no() const { return false; }
    bool yes() const { return true; }
    QString identity() const { return QStringLiteral("Jellymorph"); }
    QString desktopEntry() const { return QStringLiteral("jellymorph"); }
    QStringList none() const { return {}; }

public slots:
    void Raise()
    {
        for (QWindow *window : QGuiApplication::topLevelWindows()) {
            if (window->type() == Qt::Window) {
                window->raise();
                window->requestActivate();
            }
        }
    }
    void Quit() {}
};

/** org.mpris.MediaPlayer2.Player: what plays, and the keys. */
class PlayerAdaptor : public QDBusAbstractAdaptor
{
    Q_OBJECT
    Q_CLASSINFO("D-Bus Interface", "org.mpris.MediaPlayer2.Player")
    Q_PROPERTY(QString PlaybackStatus READ playbackStatus)
    Q_PROPERTY(QVariantMap Metadata READ metadata)
    Q_PROPERTY(bool CanGoNext READ canGoNext)
    Q_PROPERTY(bool CanGoPrevious READ no)
    Q_PROPERTY(bool CanPlay READ active)
    Q_PROPERTY(bool CanPause READ active)
    Q_PROPERTY(bool CanSeek READ no)
    Q_PROPERTY(bool CanControl READ yes)
    Q_PROPERTY(double Rate READ one)
    Q_PROPERTY(double MinimumRate READ one)
    Q_PROPERTY(double MaximumRate READ one)
    Q_PROPERTY(double Volume READ one)
    Q_PROPERTY(qlonglong Position READ position)

public:
    PlayerAdaptor(SystemMedia *media, const State *state) : QDBusAbstractAdaptor(media), m_media(media), m_state(state)
    {
    }

    bool active() const { return !m_state->title.isEmpty(); }
    bool canGoNext() const { return active() && m_state->canGoNext; }
    bool no() const { return false; }
    bool yes() const { return true; }
    double one() const { return 1; }
    qlonglong position() const { return 0; }

    QString playbackStatus() const
    {
        if (!active())
            return QStringLiteral("Stopped");
        return m_state->paused ? QStringLiteral("Paused") : QStringLiteral("Playing");
    }

    QVariantMap metadata() const
    {
        if (!active())
            return {};
        QVariantMap data{
            {QStringLiteral("mpris:trackid"), QVariant::fromValue(QDBusObjectPath(QStringLiteral("/io/github/lua_x/jellymorph/current")))},
            {QStringLiteral("xesam:title"), m_state->title},
        };
        if (!m_state->subtitle.isEmpty())
            data.insert(QStringLiteral("xesam:artist"), QStringList{m_state->subtitle});
        if (m_state->artwork.isValid())
            data.insert(QStringLiteral("mpris:artUrl"), m_state->artwork.toString());
        return data;
    }

public slots:
    void Play() { request(QStringLiteral("play")); }
    void Pause() { request(QStringLiteral("pause")); }
    void PlayPause() { request(m_state->paused ? QStringLiteral("play") : QStringLiteral("pause")); }
    void Stop() { request(QStringLiteral("stop")); }
    void Next()
    {
        if (canGoNext())
            request(QStringLiteral("next"));
    }
    void Previous() {}
    void Seek(qlonglong) {}
    void SetPosition(const QDBusObjectPath &, qlonglong) {}
    void OpenUri(const QString &) {}

private:
    void request(const QString &name)
    {
        if (active())
            emit m_media->action(name);
    }

    SystemMedia *m_media;
    const State *m_state;
};

} // namespace

struct SystemMedia::Native
{
    State state;
    PlayerAdaptor *player = nullptr;
    // The bus name while a title is open; desktops list every player that has one.
    QString service;
};

SystemMedia::SystemMedia(QObject *parent) : QObject(parent), d(std::make_unique<Native>())
{
    new RootAdaptor(this);
    d->player = new PlayerAdaptor(this, &d->state);
    QDBusConnection::sessionBus().registerObject(objectPath, this, QDBusConnection::ExportAdaptors);
}

SystemMedia::~SystemMedia()
{
    if (!d->service.isEmpty())
        QDBusConnection::sessionBus().unregisterService(d->service);
}

void SystemMedia::setTitle(const QString &title, const QString &subtitle, const QUrl &artwork, bool canGoNext)
{
    d->state.title = title;
    d->state.subtitle = subtitle;
    d->state.artwork = artwork;
    d->state.canGoNext = canGoNext;

    QDBusConnection bus = QDBusConnection::sessionBus();
    if (title.isEmpty()) {
        if (!d->service.isEmpty())
            bus.unregisterService(d->service);
        d->service.clear();
        return;
    }
    if (d->service.isEmpty()) {
        // A second running app takes a name of its own, as MPRIS allows.
        const QString name = QStringLiteral("org.mpris.MediaPlayer2.jellymorph");
        const QString instance = name + QStringLiteral(".instance") + QString::number(QCoreApplication::applicationPid());
        if (bus.registerService(name))
            d->service = name;
        else if (bus.registerService(instance))
            d->service = instance;
        return; // The desktop reads every property when the name appears.
    }
    announce({{QStringLiteral("Metadata"), d->player->metadata()},
              {QStringLiteral("PlaybackStatus"), d->player->playbackStatus()},
              {QStringLiteral("CanGoNext"), d->player->canGoNext()}});
}

void SystemMedia::setPaused(bool paused)
{
    d->state.paused = paused;
    if (!d->service.isEmpty())
        announce({{QStringLiteral("PlaybackStatus"), d->player->playbackStatus()}});
}

#include "SystemMedia_linux.moc"
