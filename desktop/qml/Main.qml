import QtCore
import QtQuick
import QtQuick.Dialogs
import QtWebChannel
import QtWebEngine
import Jellymorph

Window {
    id: window

    required property WebEngineProfile profile

    function isAppUrl(url) {
        return url.toString().startsWith("app://jellymorph/")
    }

    function openExternally(url) {
        // Only web addresses; other schemes could start programs on the computer.
        if (/^https?:\/\//.test(url.toString()))
            Qt.openUrlExternally(url)
    }

    function leaveFullScreen() {
        window.visibility = saved.maximized ? Window.Maximized : Window.Windowed
    }

    // A place on a screen that is no longer connected would open the window out of reach.
    function onScreen(x, y) {
        return Qt.application.screens.some(screen => x + 100 > screen.virtualX && x < screen.virtualX + screen.width - 100
                                           && y >= screen.virtualY && y < screen.virtualY + screen.height - 50)
    }

    width: 1280
    height: 800
    minimumWidth: 360
    minimumHeight: 480
    // Shown once the last size and place are back (Component.onCompleted).
    visible: false
    color: "#0d0f13"
    title: web.title !== "" ? web.title : "Jellymorph"

    // The window between starts: the last normal size and place, and whether it was maximized.
    // Full screen is never kept.
    Settings {
        id: saved

        property int x
        property int y
        property int width
        property int height
        property bool maximized

        location: StandardPaths.writableLocation(StandardPaths.AppConfigLocation) + "/window.ini"
        category: "window"
    }

    // The geometry of maximizing and of full screen arrives just before the state change; the
    // delay skips it.
    Timer {
        id: rememberGeometry

        interval: 300
        onTriggered: {
            if (window.visibility !== Window.Windowed)
                return
            saved.x = window.x
            saved.y = window.y
            saved.width = window.width
            saved.height = window.height
        }
    }

    onXChanged: rememberGeometry.restart()
    onYChanged: rememberGeometry.restart()
    onWidthChanged: rememberGeometry.restart()
    onHeightChanged: rememberGeometry.restart()
    onVisibilityChanged: {
        if (visibility === Window.Windowed || visibility === Window.Maximized)
            saved.maximized = visibility === Window.Maximized
        // F11 or the system ended full screen: the page leaves its full screen too.
        if (visibility !== Window.FullScreen && web.isFullScreen)
            web.fullScreenCancelled()
    }

    Component.onCompleted: {
        if (saved.width > 0 && onScreen(saved.x, saved.y)) {
            x = saved.x
            y = saved.y
            width = saved.width
            height = saved.height
        }
        visibility = saved.maximized ? Window.Maximized : Window.Windowed
    }

    // Full screen for the whole app, as in browsers.
    Shortcut {
        sequence: Qt.platform.os === "osx" ? StandardKey.FullScreen : "F11"
        onActivated: {
            if (window.visibility === Window.FullScreen)
                window.leaveFullScreen()
            else
                window.visibility = Window.FullScreen
        }
    }

    // For file fields that take several files: Qt WebEngine asks for them, but its own dialog only
    // lets one be chosen (seen with 6.10.3). Everything else stays with that dialog.
    FileDialog {
        id: fileDialog

        property var request: null

        // The page wants paths, the dialog has URLs: file:///C:/x, file://server/share/x, file:///x.
        function localPath(url) {
            const path = decodeURIComponent(url.toString()).slice("file://".length)
            if (Qt.platform.os !== "windows")
                return path
            return path.startsWith("/") ? path.slice(1) : "//" + path
        }

        function ask(fileRequest) {
            const types = fileRequest.acceptedMimeTypes
            const endings = types.length > 0 && types.every(type => type.startsWith("."))
            request = fileRequest
            // Qt WebEngine's own wording and translation.
            nameFilters = endings ? [qsTranslate("FilePickerController", "Accepted types (%1)").arg(types.map(type => "*" + type).join(" "))] : []
            open()
        }

        fileMode: FileDialog.OpenFiles
        onAccepted: request.dialogAccept(selectedFiles.map(localPath))
        onRejected: request.dialogReject()
    }

    // mpv for the app's player (docs/desktop.md §2): the picture lies below the web view.
    MpvPlayer {
        id: player

        WebChannel.id: "player"
    }

    MpvVideo {
        anchors.fill: parent
        player: player
    }

    WebChannel {
        id: channel

        registeredObjects: [player]
    }

    WebEngineView {
        id: web

        anchors.fill: parent
        // Keys work from the start, not only after the first click into the page.
        focus: true
        profile: window.profile
        webChannel: channel
        url: "app://jellymorph/"
        // The app makes its page transparent while mpv plays below it (docs/desktop.md §2).
        backgroundColor: "transparent"
        settings.fullScreenSupportEnabled: true
        settings.playbackRequiresUserGesture: false

        onFullScreenRequested: request => {
            request.accept()
            if (request.toggleOn)
                window.visibility = Window.FullScreen
            else
                window.leaveFullScreen()
        }
        // A menu only where it helps: cut, copy and paste in text fields and for selected text. Elsewhere
        // it would offer browser commands (back, reload, the page source) that do not belong in the app.
        onContextMenuRequested: request => {
            if (!request.isContentEditable && request.selectedText === "")
                request.accepted = true
        }
        onFileDialogRequested: request => {
            if (request.mode !== FileDialogRequest.FileModeOpenMultiple)
                return
            request.accepted = true
            fileDialog.ask(request)
        }
        // Links that leave the app (server administration, websites) open in the browser.
        onNewWindowRequested: request => window.openExternally(request.requestedUrl)
        onNavigationRequested: request => {
            if (window.isAppUrl(request.url)) {
                request.accept()
                return
            }
            request.reject()
            if (request.isMainFrame)
                window.openExternally(request.url)
        }
    }
}
