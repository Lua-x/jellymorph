#include "MpvVideo.h"

#include "MpvPlayer.h"

#include <QOpenGLContext>
#include <QOpenGLFramebufferObject>
#include <QOpenGLFunctions>
#include <QQuickOpenGLUtils>
#include <mpv/render_gl.h>

namespace {

class MpvRenderer : public QQuickFramebufferObject::Renderer
{
public:
    MpvRenderer(std::shared_ptr<mpv_handle> mpv, std::shared_ptr<MpvVideo::UpdateTarget> target)
        : m_mpv(std::move(mpv)), m_target(std::move(target))
    {
    }

    ~MpvRenderer() override
    {
        // Runs on the render thread with the OpenGL context current, before the handle can go.
        if (m_context) {
            mpv_render_context_set_update_callback(m_context, nullptr, nullptr);
            mpv_render_context_free(m_context);
        }
    }

    QOpenGLFramebufferObject *createFramebufferObject(const QSize &size) override
    {
        if (!m_context)
            createContext();
        return new QOpenGLFramebufferObject(size);
    }

    void render() override
    {
        // A new framebuffer holds whatever the graphics memory held before, and the page shows
        // it while a video opens: black until mpv draws.
        QOpenGLFunctions *gl = QOpenGLContext::currentContext()->functions();
        gl->glDisable(GL_SCISSOR_TEST);
        gl->glClearColor(0, 0, 0, 1);
        gl->glClear(GL_COLOR_BUFFER_BIT);
        if (!m_context)
            return;
        QOpenGLFramebufferObject *fbo = framebufferObject();
        mpv_opengl_fbo target{static_cast<int>(fbo->handle()), fbo->width(), fbo->height(), 0};
        int flipY = 0;
        // By default mpv blocks here until the frame's display time, up to a whole frame. That
        // stalls Qt's render thread, the GUI thread waits for it in every sync, and the web page
        // above the video stops updating (Chromium's UI thread is the GUI thread).
        int block = 0;
        mpv_render_param params[] = {{MPV_RENDER_PARAM_OPENGL_FBO, &target},
                                     {MPV_RENDER_PARAM_FLIP_Y, &flipY},
                                     {MPV_RENDER_PARAM_BLOCK_FOR_TARGET_TIME, &block},
                                     {MPV_RENDER_PARAM_INVALID, nullptr}};
        mpv_render_context_render(m_context, params);
        // mpv changes the OpenGL state Qt Quick relies on.
        QQuickOpenGLUtils::resetOpenGLState();
    }

private:
    void createContext()
    {
        if (!m_mpv)
            return;
        mpv_opengl_init_params gl{[](void *, const char *name) -> void * {
                                      QOpenGLContext *context = QOpenGLContext::currentContext();
                                      return context ? reinterpret_cast<void *>(
                                                           context->getProcAddress(name))
                                                     : nullptr;
                                  },
                                  nullptr};
        mpv_render_param params[] = {
            {MPV_RENDER_PARAM_API_TYPE, const_cast<char *>(MPV_RENDER_API_TYPE_OPENGL)},
            {MPV_RENDER_PARAM_OPENGL_INIT_PARAMS, &gl},
            {MPV_RENDER_PARAM_INVALID, nullptr}};
        if (mpv_render_context_create(&m_context, m_mpv.get(), params) < 0) {
            qWarning("Jellymorph: mpv cannot draw with this OpenGL context");
            m_context = nullptr;
            return;
        }
        mpv_render_context_set_update_callback(
            m_context,
            [](void *data) {
                auto *target = static_cast<MpvVideo::UpdateTarget *>(data);
                std::lock_guard lock(target->mutex);
                if (target->item)
                    QMetaObject::invokeMethod(target->item, &QQuickItem::update,
                                              Qt::QueuedConnection);
            },
            m_target.get());
    }

    std::shared_ptr<mpv_handle> m_mpv;
    std::shared_ptr<MpvVideo::UpdateTarget> m_target;
    mpv_render_context *m_context = nullptr;
};

} // namespace

MpvVideo::MpvVideo(QQuickItem *parent) : QQuickFramebufferObject(parent)
{
    m_target->item = this;
}

MpvVideo::~MpvVideo()
{
    std::lock_guard lock(m_target->mutex);
    m_target->item = nullptr;
}

void MpvVideo::setPlayer(MpvPlayer *player)
{
    if (m_player == player)
        return;
    m_player = player;
    emit playerChanged();
    update();
}

QQuickFramebufferObject::Renderer *MpvVideo::createRenderer() const
{
    // Called on the render thread while the GUI thread waits, so reading the player is safe.
    return new MpvRenderer(m_player ? m_player->handle() : nullptr, m_target);
}
