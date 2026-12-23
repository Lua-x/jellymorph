#include "SystemMedia.h"

#include <QAbstractNativeEventFilter>
#include <QGuiApplication>
#include <QWindow>

#include <windows.h>
#include <unknwn.h>

#include <systemmediatransportcontrolsinterop.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Media.h>
#include <winrt/Windows.Storage.Streams.h>

using namespace winrt::Windows::Media;

namespace {

winrt::hstring text(const QString &value)
{
    return winrt::hstring(reinterpret_cast<const wchar_t *>(value.utf16()), uint32_t(value.size()));
}

HWND mainWindow()
{
    for (QWindow *window : QGuiApplication::topLevelWindows()) {
        if (window->type() == Qt::Window)
            return reinterpret_cast<HWND>(window->winId());
    }
    return nullptr;
}

} // namespace

struct SystemMedia::Native : QAbstractNativeEventFilter
{
    SystemMediaTransportControls controls{nullptr};
    winrt::event_token buttonPressed;
    bool active = false;
    bool paused = true;

    // A media key typed into the focused window already reached the page as a key event. Qt
    // passes it on to Windows as well (for other players), and Windows would hand it to these
    // controls, so the page would get it a second time and undo it.
    bool nativeEventFilter(const QByteArray &, void *message, qintptr *result) override
    {
        const auto *msg = static_cast<const MSG *>(message);
        if (!active || msg->message != WM_APPCOMMAND || GET_DEVICE_LPARAM(msg->lParam) != FAPPCOMMAND_KEY)
            return false;
        switch (GET_APPCOMMAND_LPARAM(msg->lParam)) {
        case APPCOMMAND_MEDIA_PLAY_PAUSE:
        case APPCOMMAND_MEDIA_PLAY:
        case APPCOMMAND_MEDIA_PAUSE:
        case APPCOMMAND_MEDIA_STOP:
        case APPCOMMAND_MEDIA_NEXTTRACK:
            *result = TRUE;
            return true;
        default:
            return false;
        }
    }

    void showStatus()
    {
        controls.PlaybackStatus(!active  ? MediaPlaybackStatus::Closed
                                : paused ? MediaPlaybackStatus::Paused
                                         : MediaPlaybackStatus::Playing);
    }
};

SystemMedia::SystemMedia(QObject *parent) : QObject(parent), d(std::make_unique<Native>())
{
    QCoreApplication::instance()->installNativeEventFilter(d.get());
}

SystemMedia::~SystemMedia()
{
    QCoreApplication::instance()->removeNativeEventFilter(d.get());
    if (d->controls) {
        d->controls.ButtonPressed(d->buttonPressed);
        d->controls.IsEnabled(false);
    }
}

void SystemMedia::setTitle(const QString &title, const QString &subtitle, const QUrl &artwork, bool canGoNext)
{
    d->active = !title.isEmpty();
    if (!d->controls) {
        const HWND window = mainWindow();
        if (!d->active || !window)
            return;
        try {
            auto interop = winrt::get_activation_factory<SystemMediaTransportControls,
                                                         ISystemMediaTransportControlsInterop>();
            winrt::check_hresult(interop->GetForWindow(window, winrt::guid_of<SystemMediaTransportControls>(),
                                                       winrt::put_abi(d->controls)));
        } catch (const winrt::hresult_error &error) {
            qWarning("Jellymorph: no system media controls (%ls)", error.message().c_str());
            d->controls = nullptr;
            return;
        }
        d->controls.IsPlayEnabled(true);
        d->controls.IsPauseEnabled(true);
        d->controls.IsStopEnabled(true);
        d->buttonPressed = d->controls.ButtonPressed(
            [this](const auto &, const SystemMediaTransportControlsButtonPressedEventArgs &args) {
                QString name;
                switch (args.Button()) {
                case SystemMediaTransportControlsButton::Play:
                    name = QStringLiteral("play");
                    break;
                case SystemMediaTransportControlsButton::Pause:
                    name = QStringLiteral("pause");
                    break;
                case SystemMediaTransportControlsButton::Stop:
                    name = QStringLiteral("stop");
                    break;
                case SystemMediaTransportControlsButton::Next:
                    name = QStringLiteral("next");
                    break;
                default:
                    return;
                }
                // Windows calls from a thread of its own.
                QMetaObject::invokeMethod(this, [this, name] { emit action(name); }, Qt::QueuedConnection);
            });
    }

    auto display = d->controls.DisplayUpdater();
    display.ClearAll();
    if (d->active) {
        display.Type(MediaPlaybackType::Video);
        display.VideoProperties().Title(text(title));
        display.VideoProperties().Subtitle(text(subtitle));
        if (artwork.isValid()) {
            display.Thumbnail(winrt::Windows::Storage::Streams::RandomAccessStreamReference::CreateFromUri(
                winrt::Windows::Foundation::Uri(text(artwork.toString()))));
        }
    }
    display.Update();
    d->controls.IsNextEnabled(canGoNext);
    d->controls.IsEnabled(d->active);
    d->showStatus();
}

void SystemMedia::setPaused(bool paused)
{
    d->paused = paused;
    if (d->controls)
        d->showStatus();
}
