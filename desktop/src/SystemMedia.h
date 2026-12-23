#pragma once

#include <QObject>
#include <QUrl>

#include <memory>

/**
 * The system's media controls (docs/desktop.md §2): media keys, headset buttons and the system's
 * media overlay reach the player while the app is in the background too. One implementation per
 * system: SystemMediaTransportControls on Windows, the Now Playing center on macOS, MPRIS on
 * Linux. MpvPlayer tells it what plays and passes its actions on to the page.
 */
class SystemMedia : public QObject
{
    Q_OBJECT

public:
    explicit SystemMedia(QObject *parent);
    ~SystemMedia() override;

    /** What plays; an empty title closes the session. */
    void setTitle(const QString &title, const QString &subtitle, const QUrl &artwork, bool canGoNext);
    void setPaused(bool paused);

signals:
    /** play, pause, stop or next */
    void action(const QString &name);

private:
    struct Native;
    std::unique_ptr<Native> d;
};
