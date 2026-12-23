#include "AppScheme.h"

#include <QBuffer>
#include <QFile>
#include <QFileInfo>
#include <QHash>
#include <QWebEngineUrlRequestJob>
#include <QWebEngineUrlScheme>

const QByteArray AppScheme::scheme = QByteArrayLiteral("app");

namespace {

const QString host = QStringLiteral("jellymorph");

// The desktop app talks to Jellyfin directly (no proxy, no demo) and tells the app that it runs in
// the shell (window.__jellymorphNative, docs/desktop.md §2). data-desktop must be on <html> before
// the first paint, see base.css.
const QByteArray config =
    QByteArrayLiteral("window.__APP_CONFIG__ = {};\n"
                      "window.__jellymorphNative = { api: 1 };\n"
                      "document.documentElement.setAttribute('data-desktop', '');\n");

QByteArray contentType(const QString &suffix)
{
    static const QHash<QString, QByteArray> types = {
        {QStringLiteral("html"), QByteArrayLiteral("text/html")},
        {QStringLiteral("js"), QByteArrayLiteral("text/javascript")},
        {QStringLiteral("mjs"), QByteArrayLiteral("text/javascript")},
        {QStringLiteral("css"), QByteArrayLiteral("text/css")},
        {QStringLiteral("json"), QByteArrayLiteral("application/json")},
        {QStringLiteral("webmanifest"), QByteArrayLiteral("application/manifest+json")},
        {QStringLiteral("svg"), QByteArrayLiteral("image/svg+xml")},
        {QStringLiteral("png"), QByteArrayLiteral("image/png")},
        {QStringLiteral("jpg"), QByteArrayLiteral("image/jpeg")},
        {QStringLiteral("webp"), QByteArrayLiteral("image/webp")},
        {QStringLiteral("woff2"), QByteArrayLiteral("font/woff2")},
        {QStringLiteral("woff"), QByteArrayLiteral("font/woff")},
        {QStringLiteral("vtt"), QByteArrayLiteral("text/vtt")},
        {QStringLiteral("mp4"), QByteArrayLiteral("video/mp4")},
    };
    return types.value(suffix.toLower(), QByteArrayLiteral("application/octet-stream"));
}

} // namespace

void AppScheme::registerScheme()
{
    QWebEngineUrlScheme definition(scheme);
    definition.setSyntax(QWebEngineUrlScheme::Syntax::Host);
    // Secure like https, so the app gets the same browser features; CORS and fetch for its own
    // module scripts and theme files.
    definition.setFlags(QWebEngineUrlScheme::SecureScheme | QWebEngineUrlScheme::CorsEnabled
                        | QWebEngineUrlScheme::FetchApiAllowed);
    QWebEngineUrlScheme::registerScheme(definition);
}

AppScheme::AppScheme(const QString &root, QObject *parent)
    : QWebEngineUrlSchemeHandler(parent), m_root(root)
{
    if (!m_root.exists(QStringLiteral("index.html")))
        qWarning("Jellymorph: no web app in %s", qPrintable(m_root.absolutePath()));
}

void AppScheme::requestStarted(QWebEngineUrlRequestJob *job)
{
    const QUrl url = job->requestUrl();
    if (job->requestMethod() != "GET" || url.host() != host) {
        job->fail(QWebEngineUrlRequestJob::RequestDenied);
        return;
    }

    const QString path = QDir::cleanPath(url.path());
    if (path == QLatin1String("/config.js")) {
        auto *buffer = new QBuffer(job);
        buffer->setData(config);
        job->reply(QByteArrayLiteral("text/javascript"), buffer);
        return;
    }

    if (path == QLatin1String("/qwebchannel.js")) {
        // Qt's client for the QWebChannel the shell offers the app (the `player` object).
        auto *script = new QFile(QStringLiteral(":/qtwebchannel/qwebchannel.js"), job);
        if (!script->open(QIODevice::ReadOnly)) {
            job->fail(QWebEngineUrlRequestJob::UrlNotFound);
            return;
        }
        job->reply(QByteArrayLiteral("text/javascript"), script);
        return;
    }

    QFileInfo file(m_root.filePath(path.mid(1)));
    const QString root = m_root.canonicalPath() + QLatin1Char('/');
    if (!file.isFile() || !file.canonicalFilePath().startsWith(root)) {
        if (path.startsWith(QLatin1String("/assets/"))) {
            job->fail(QWebEngineUrlRequestJob::UrlNotFound);
            return;
        }
        file = QFileInfo(m_root.filePath(QStringLiteral("index.html")));
    }

    auto *device = new QFile(file.filePath(), job);
    if (!device->open(QIODevice::ReadOnly)) {
        job->fail(QWebEngineUrlRequestJob::UrlNotFound);
        return;
    }
    job->reply(contentType(file.suffix()), device);
}
