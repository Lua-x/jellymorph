#include "SystemMedia.h"

#import <MediaPlayer/MediaPlayer.h>

#include <utility>
#include <vector>

// The Now Playing center: macOS hands media keys, headset buttons and the Control Center's
// controls only to the app it shows there, never as key events.

struct SystemMedia::Native
{
    QString title;
    QString subtitle;
    bool paused = true;

    void show() const
    {
        MPNowPlayingInfoCenter *center = [MPNowPlayingInfoCenter defaultCenter];
        if (title.isEmpty()) {
            center.nowPlayingInfo = nil;
            center.playbackState = MPNowPlayingPlaybackStateStopped;
            return;
        }
        center.nowPlayingInfo = @{
            MPMediaItemPropertyTitle : title.toNSString(),
            MPMediaItemPropertyArtist : subtitle.toNSString(),
            MPNowPlayingInfoPropertyMediaType : @(MPNowPlayingInfoMediaTypeVideo),
            MPNowPlayingInfoPropertyPlaybackRate : @(paused ? 0.0 : 1.0),
        };
        center.playbackState = paused ? MPNowPlayingPlaybackStatePaused : MPNowPlayingPlaybackStatePlaying;
    }
};

namespace {

// The commands this app answers; the toggle has no name of its own.
std::vector<std::pair<MPRemoteCommand *, QString>> commands()
{
    MPRemoteCommandCenter *center = [MPRemoteCommandCenter sharedCommandCenter];
    return {{center.playCommand, QStringLiteral("play")},
            {center.pauseCommand, QStringLiteral("pause")},
            {center.stopCommand, QStringLiteral("stop")},
            {center.nextTrackCommand, QStringLiteral("next")},
            {center.togglePlayPauseCommand, QString()}};
}

} // namespace

SystemMedia::SystemMedia(QObject *parent) : QObject(parent), d(std::make_unique<Native>())
{
    for (const auto &entry : commands()) {
        MPRemoteCommand *command = entry.first;
        const QString name = entry.second;
        command.enabled = NO;
        // Called on the main thread.
        [command addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
            (void)event;
            if (d->title.isEmpty())
                return MPRemoteCommandHandlerStatusCommandFailed;
            if (!name.isEmpty())
                emit action(name);
            else
                emit action(d->paused ? QStringLiteral("play") : QStringLiteral("pause"));
            return MPRemoteCommandHandlerStatusSuccess;
        }];
    }
}

SystemMedia::~SystemMedia()
{
    for (const auto &entry : commands())
        [entry.first removeTarget:nil];
    [MPNowPlayingInfoCenter defaultCenter].nowPlayingInfo = nil;
}

void SystemMedia::setTitle(const QString &title, const QString &subtitle, const QUrl &, bool canGoNext)
{
    d->title = title;
    d->subtitle = subtitle;
    for (const auto &entry : commands())
        entry.first.enabled = !title.isEmpty() && (entry.second != QLatin1String("next") || canGoNext);
    d->show();
}

void SystemMedia::setPaused(bool paused)
{
    d->paused = paused;
    if (!d->title.isEmpty())
        d->show();
}
