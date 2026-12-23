#include "AppScheme.h"

#include <QGuiApplication>
#include <QIcon>
#include <QQmlApplicationEngine>
#include <QQuickWebEngineProfile>
#include <QQuickWindow>
#include <QTimer>
#include <QTranslator>
#include <QtWebEngineQuick/qtwebenginequickglobal.h>

namespace {

QString webRoot()
{
    const QString overridden = qEnvironmentVariable("JELLYMORPH_WEB_DIR");
    if (!overridden.isEmpty())
        return overridden;
#ifdef Q_OS_MACOS
    return QCoreApplication::applicationDirPath() + QStringLiteral("/../Resources/web");
#else
    return QCoreApplication::applicationDirPath() + QStringLiteral("/web");
#endif
}

} // namespace

int main(int argc, char *argv[])
{
    QCoreApplication::setApplicationName(QStringLiteral("Jellymorph"));
    QCoreApplication::setApplicationVersion(QStringLiteral(JELLYMORPH_VERSION));

    AppScheme::registerScheme();
    // mpv draws through OpenGL into the Qt Quick scene below the web view (docs/desktop.md §2).
    QQuickWindow::setGraphicsApi(QSGRendererInterface::OpenGL);
    QtWebEngineQuick::initialize();

    QGuiApplication app(argc, argv);
    // Qt's own texts, such as the context menu of text fields, in the system's language.
    QTranslator qtTexts;
    if (qtTexts.load(QLocale(), QStringLiteral("qtwebengine"), QStringLiteral("_"), QStringLiteral(":/i18n")))
        QCoreApplication::installTranslator(&qtTexts);
#ifdef Q_OS_LINUX
    // Wayland desktops find the name and icon through the .desktop file, X11 takes the window icon.
    QGuiApplication::setDesktopFileName(QStringLiteral("jellymorph"));
    QGuiApplication::setWindowIcon(QIcon(QStringLiteral(":/jellymorph.png")));
#endif

    // A named profile keeps sign-in, settings and the picture cache between starts.
    auto *profile = new QQuickWebEngineProfile(QStringLiteral("Jellymorph"), &app);
    profile->setHttpCacheType(QQuickWebEngineProfile::DiskHttpCache);
    profile->installUrlSchemeHandler(AppScheme::scheme, new AppScheme(webRoot(), profile));

    QQmlApplicationEngine engine;
    engine.setInitialProperties({{QStringLiteral("profile"), QVariant::fromValue(profile)}});
    QObject::connect(
        &engine, &QQmlApplicationEngine::objectCreationFailed, &app,
        [] { QCoreApplication::exit(1); }, Qt::QueuedConnection);
    engine.loadFromModule("Jellymorph", "Main");

    // For scripted checks: JELLYMORPH_GRAB=<file.png> saves the whole window, video included,
    // every two seconds (the web view alone cannot show what mpv draws below it).
    if (const QString grab = qEnvironmentVariable("JELLYMORPH_GRAB"); !grab.isEmpty()) {
        auto *window = qobject_cast<QQuickWindow *>(engine.rootObjects().value(0));
        auto *timer = new QTimer(&app);
        QObject::connect(timer, &QTimer::timeout, window, [window, grab] { window->grabWindow().save(grab); });
        timer->start(2000);
    }

    return app.exec();
}
