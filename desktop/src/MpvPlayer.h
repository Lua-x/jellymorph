#pragma once

#include <QObject>
#include <QVariant>
#include <QtQml/qqmlregistration.h>

#include <memory>

struct mpv_handle;
class SystemMedia;

/**
 * mpv for the web app: the `player` object on the QWebChannel (docs/desktop.md §2–3). The page
 * gets these methods and nothing else of mpv; they only take web addresses, so the page cannot
 * use mpv to read local files or start programs. MpvVideo draws the picture.
 */
class MpvPlayer : public QObject
{
    Q_OBJECT
    QML_ELEMENT

public:
    explicit MpvPlayer(QObject *parent = nullptr);
    ~MpvPlayer() override;

    std::shared_ptr<mpv_handle> handle() const { return m_mpv; }

    /** Opens a stream paused at startSeconds; play with setPaused(false). */
    Q_INVOKABLE void load(const QString &url, double startSeconds);
    Q_INVOKABLE void stop();
    Q_INVOKABLE void setPaused(bool paused);
    Q_INVOKABLE void seek(double seconds);
    /** 0–100. */
    Q_INVOKABLE void setVolume(double volume);
    Q_INVOKABLE void setMuted(bool muted);
    Q_INVOKABLE void setSpeed(double speed);
    /** mpv track ids from track-list; 0 switches the track off. */
    Q_INVOKABLE void setAudioTrack(int id);
    Q_INVOKABLE void setSubtitleTrack(int id);
    /** Adds and shows a subtitle file from the server. */
    Q_INVOKABLE void addSubtitle(const QString &url, const QString &title, const QString &language);
    /** What the system's media controls show (SystemMedia); an empty title removes it. */
    Q_INVOKABLE void setMediaInfo(const QString &title, const QString &subtitle, const QString &artwork,
                                  bool canGoNext);

protected:
    bool event(QEvent *event) override;

signals:
    /** An observed mpv property changed (time-pos at most four times a second). */
    void propertyChanged(const QString &name, const QVariant &value);
    /** file-loaded (with duration and track-list), end-file (reason, error), playback-restart. */
    void playerEvent(const QString &name, const QVariantMap &data);
    /** A media key or the system's media controls: play, pause, stop or next. */
    void mediaAction(const QString &action);

private:
    void processEvents();
    void command(std::initializer_list<QByteArray> args);
    void setFlag(const char *name, bool value);
    void setDouble(const char *name, double value);
    void setString(const char *name, const QByteArray &value);

    std::shared_ptr<mpv_handle> m_mpv;
    SystemMedia *m_media;
    double m_lastTime = -1;
    double m_lastCacheTime = -1;
};
