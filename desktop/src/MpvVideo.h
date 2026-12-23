#pragma once

#include <QPointer>
#include <QQuickFramebufferObject>
#include <QtQml/qqmlregistration.h>

#include <memory>
#include <mutex>

class MpvPlayer;

/**
 * The picture of an MpvPlayer: mpv renders through its OpenGL render API into this item's
 * framebuffer, below the web view (docs/desktop.md §2). Needs Qt Quick on OpenGL (main.cpp).
 */
class MpvVideo : public QQuickFramebufferObject
{
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(MpvPlayer *player READ player WRITE setPlayer NOTIFY playerChanged FINAL)

public:
    /** Lets mpv's threads ask for a new frame without touching a destroyed item. */
    struct UpdateTarget
    {
        std::mutex mutex;
        MpvVideo *item = nullptr;
    };

    explicit MpvVideo(QQuickItem *parent = nullptr);
    ~MpvVideo() override;

    MpvPlayer *player() const { return m_player; }
    void setPlayer(MpvPlayer *player);

    Renderer *createRenderer() const override;

signals:
    void playerChanged();

private:
    QPointer<MpvPlayer> m_player;
    std::shared_ptr<UpdateTarget> m_target = std::make_shared<UpdateTarget>();
};
