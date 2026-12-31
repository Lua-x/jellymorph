cmake_minimum_required(VERSION 3.21)

project(jellymorph-desktop VERSION 1.10.0 LANGUAGES CXX)

# Below 20 the Windows SDK's C++/WinRT headers use coroutines that Visual Studio 2026 rejects.
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Qt6 6.8 REQUIRED COMPONENTS Gui OpenGL Quick WebEngineQuick WebChannel)
qt_standard_project_setup(REQUIRES 6.8)

qt_add_executable(jellymorph WIN32 MACOSX_BUNDLE
    src/main.cpp
    src/AppScheme.cpp src/AppScheme.h
)

qt_add_qml_module(jellymorph
    URI Jellymorph
    VERSION 1.0
    QML_FILES qml/Main.qml
    SOURCES src/MpvPlayer.cpp src/MpvPlayer.h src/MpvVideo.cpp src/MpvVideo.h
)

# build/app holds exactly what ships: the executable or bundle, libmpv on Windows, the web app and,
# after deployment, Qt (docs/desktop.md §5).
set_target_properties(jellymorph PROPERTIES RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/app")

# Icon and version per system (packaging/, rendered by scripts/render-icons.ts).
if(WIN32)
    configure_file(packaging/windows/jellymorph.rc.in jellymorph.rc @ONLY)
    target_sources(jellymorph PRIVATE "${CMAKE_CURRENT_BINARY_DIR}/jellymorph.rc")
elseif(APPLE)
    set(icon packaging/macos/jellymorph.icns)
    set_source_files_properties(${icon} PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
    target_sources(jellymorph PRIVATE ${icon})
    set_target_properties(jellymorph PROPERTIES
        OUTPUT_NAME Jellymorph
        MACOSX_BUNDLE_BUNDLE_NAME Jellymorph
        MACOSX_BUNDLE_GUI_IDENTIFIER io.github.lua-x.jellymorph
        MACOSX_BUNDLE_ICON_FILE jellymorph.icns
        MACOSX_BUNDLE_SHORT_VERSION_STRING ${PROJECT_VERSION}
        MACOSX_BUNDLE_BUNDLE_VERSION ${PROJECT_VERSION})
else()
    # The window icon for X11; Wayland desktops take it from jellymorph.desktop.
    qt_add_resources(jellymorph icon PREFIX / BASE packaging/linux FILES packaging/linux/jellymorph.png)
endif()

# Qt's German texts for the context menu of text fields (main.cpp).
set(qt_translations "${QT6_INSTALL_PREFIX}/${QT6_INSTALL_TRANSLATIONS}")
qt_add_resources(jellymorph qt-texts PREFIX /i18n BASE "${qt_translations}" FILES "${qt_translations}/qtwebengine_de.qm")

# The system's media controls, one implementation per system (src/SystemMedia.h).
target_sources(jellymorph PRIVATE src/SystemMedia.h)
if(WIN32)
    target_sources(jellymorph PRIVATE src/SystemMedia_win.cpp)
    target_link_libraries(jellymorph PRIVATE windowsapp)
elseif(APPLE)
    target_sources(jellymorph PRIVATE src/SystemMedia_mac.mm)
    target_link_libraries(jellymorph PRIVATE "-framework MediaPlayer")
else()
    find_package(Qt6 REQUIRED COMPONENTS DBus)
    target_sources(jellymorph PRIVATE src/SystemMedia_linux.cpp)
    target_link_libraries(jellymorph PRIVATE Qt6::DBus)
endif()

# libmpv: a prebuilt package on Windows (docs/desktop.md §5), the system's or Homebrew's elsewhere.
if(WIN32)
    set(MPV_DIR "${CMAKE_CURRENT_SOURCE_DIR}/.deps/mpv" CACHE PATH "libmpv: include/, libmpv-2.dll, libmpv.dll.a")
    add_library(mpv SHARED IMPORTED)
    set_target_properties(mpv PROPERTIES
        IMPORTED_LOCATION "${MPV_DIR}/libmpv-2.dll"
        IMPORTED_IMPLIB "${MPV_DIR}/libmpv.dll.a"
        INTERFACE_INCLUDE_DIRECTORIES "${MPV_DIR}/include")
    # On every build, not only after linking: a new libmpv keeps its older file date when unpacked.
    add_custom_target(jellymorph-mpv ALL
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${MPV_DIR}/libmpv-2.dll" "$<TARGET_FILE_DIR:jellymorph>"
        VERBATIM)
    add_dependencies(jellymorph-mpv jellymorph)
else()
    # Not through pkg-config: Homebrew's mpv.pc asks for a libarchive that it does not find.
    find_path(MPV_INCLUDE_DIR mpv/client.h REQUIRED)
    find_library(MPV_LIBRARY mpv REQUIRED)
    add_library(mpv INTERFACE IMPORTED)
    target_include_directories(mpv INTERFACE "${MPV_INCLUDE_DIR}")
    target_link_libraries(mpv INTERFACE "${MPV_LIBRARY}")
endif()

# The generated QML type registrations include the headers by name.
target_include_directories(jellymorph PRIVATE src)
target_compile_definitions(jellymorph PRIVATE JELLYMORPH_VERSION="${PROJECT_VERSION}")
target_link_libraries(jellymorph PRIVATE Qt6::Gui Qt6::Quick Qt6::OpenGL Qt6::WebEngineQuick Qt6::WebChannel mpv)

# The web app (npm run build) lies next to the executable, in the bundle's Resources on macOS.
# Copied on every build, so a rebuilt web app is picked up without touching the shell.
set(JELLYMORPH_WEB_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../dist" CACHE PATH "The built web app")
if(APPLE)
    set(web_target "$<TARGET_BUNDLE_CONTENT_DIR:jellymorph>/Resources/web")
else()
    set(web_target "$<TARGET_FILE_DIR:jellymorph>/web")
endif()
add_custom_target(jellymorph-web ALL
    COMMAND ${CMAKE_COMMAND} -E rm -rf "${web_target}"
    COMMAND ${CMAKE_COMMAND} -E copy_directory "${JELLYMORPH_WEB_DIR}" "${web_target}"
    COMMENT "Copying the web app"
    VERBATIM)
add_dependencies(jellymorph-web jellymorph)
