#pragma once

#include <QDir>
#include <QWebEngineUrlSchemeHandler>

/**
 * Serves the bundled web app at app://jellymorph/ (docs/desktop.md §2), with the same fallback
 * as the container's nginx: unknown paths outside /assets/ get index.html. config.js comes from
 * here instead of the container's entrypoint and announces the shell to the app.
 */
class AppScheme : public QWebEngineUrlSchemeHandler
{
    Q_OBJECT

public:
    static const QByteArray scheme;

    /** Must run before the application object exists. */
    static void registerScheme();

    explicit AppScheme(const QString &root, QObject *parent = nullptr);

    void requestStarted(QWebEngineUrlRequestJob *job) override;

private:
    QDir m_root;
};
