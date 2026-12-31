#!/bin/sh
# Jellymorph container entrypoint (docs/architecture.md §15).
#
# Validates the environment, writes config.js, the web manifest and the nginx site into
# /tmp/jellymorph, then runs the command (nginx). An invalid value stops the container with a
# message naming the variable, so a typo never goes unnoticed. Nothing is written outside /tmp
# and the volumes, so the image runs with a read-only root filesystem.
set -eu

html_dir=${JELLYMORPH_HTML_DIR:-/usr/share/nginx/html}
template_dir=${JELLYMORPH_TEMPLATE_DIR:-/etc/jellymorph}
out_dir=${JELLYMORPH_RUNTIME_DIR:-/tmp/jellymorph}
# Own styles, fonts and pictures (phase 14); nginx serves them from this folder.
custom_dir=${JELLYMORPH_CUSTOM_DIR:-/custom}
# The picture cache (IMAGE_CACHE) keeps its files in a volume mounted here.
cache_dir=${JELLYMORPH_CACHE_DIR:-/cache}
# The server chosen in the app is kept in a volume mounted here.
config_dir=${JELLYMORPH_CONFIG_DIR:-/config}

# Keep in sync with src/config/theme-ids.ts (checked by src/config/theme-ids.test.ts).
theme_ids="default neon-grid crimson glass horizon constellation cobalt onyx moon"

# http(s), host name or [IPv6], optional port and base path. No query, user info or spaces, so the
# value can go into JSON, the CSP and the nginx configuration without escaping.
url_pattern='^https?://([A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*|\[[0-9A-Fa-f:.]+\])(:[0-9]{1,5})?(/[A-Za-z0-9._~%-]+)*$'

log() {
  printf 'jellymorph: %s\n' "$*" >&2
}

fail() {
  log "$*"
  exit 1
}

# true or false; empty means the default ($3).
read_bool() {
  case "$2" in
    "") printf '%s' "$3" ;;
    true | false) printf '%s' "$2" ;;
    *) fail "$1 must be true or false (got \"$2\")." ;;
  esac
}

# An http(s) URL without trailing slash; empty stays empty.
read_url() {
  value=$2
  while :; do
    case "$value" in
      */) value=${value%/} ;;
      *) break ;;
    esac
  done
  if [ -z "$value" ]; then
    return 0
  fi
  if ! printf '%s\n' "$value" | grep -Eq "$url_pattern"; then
    fail "$1 must be an http(s) address such as http://jellyfin:8096 (got \"$2\")."
  fi
  printf '%s' "$value"
}

# scheme://host[:port] of a URL.
origin_of() {
  printf '%s' "$1" | sed -E 's#^(https?://[^/]+).*$#\1#'
}

# A JSON string literal. Control characters are already removed, so only \ and " need escaping.
json_string() {
  printf '"%s"' "$(printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
}

json_or_null() {
  if [ -z "$1" ]; then
    printf 'null'
  else
    json_string "$1"
  fi
}

# --- Read and check the environment -----------------------------------------------------------

jellyfin_url=$(read_url JELLYFIN_URL "${JELLYFIN_URL:-}")
proxy_target=$(read_url JELLYFIN_PROXY_TARGET "${JELLYFIN_PROXY_TARGET:-}")
lock_server=$(read_bool LOCK_SERVER "${LOCK_SERVER:-}" false)
demo_mode=$(read_bool DEMO_MODE "${DEMO_MODE:-}" false)
theme_plugins=$(read_bool THEME_PLUGINS "${THEME_PLUGINS:-}" false)

# One server for every device, entered once in the app (1.12): with a volume at /config and no
# server given above. Once chosen it counts like JELLYFIN_PROXY_TARGET.
setup=false
if [ -z "$jellyfin_url$proxy_target" ] && [ "$demo_mode" = false ] && grep -q " $config_dir " /proc/mounts; then
  if [ -f "$config_dir/server" ]; then
    IFS= read -r saved < "$config_dir/server" || true
    proxy_target=$(read_url "The address in $config_dir/server" "$saved")
  fi
  if [ -z "$proxy_target" ]; then
    setup=true
    # Tried out: BusyBox's -w only reads the mode and takes a read-only volume for writable.
    if ! { touch "$config_dir/server.new" && rm "$config_dir/server.new"; } 2> /dev/null; then
      fail "$config_dir must be writable to keep the server chosen in the app: use a named volume (e.g. jellymorph-config:/config); a host folder must belong to the container's user (UID 101)."
    fi
  fi
fi

# Plugin themes (phase 17): every folder in /custom/themes with a theme.json, only when the
# administrator switches them on. Their code runs with every user's session, so a folder that
# does not fit stops the container instead of being skipped quietly. The app checks theme.json.
plugin_ids=""
plugins_json=""
if [ "$theme_plugins" = true ] && [ -d "$custom_dir/themes" ]; then
  for folder in "$custom_dir"/themes/*/; do
    [ -d "$folder" ] || continue
    id=$(basename "$folder")
    if ! printf '%s\n' "$id" | grep -Eq '^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$'; then
      fail "THEME_PLUGINS: the folder themes/$id needs a name of lowercase letters, digits and hyphens."
    fi
    case " $theme_ids " in
      *" $id "*) fail "THEME_PLUGINS: themes/$id has the name of a built-in theme; rename the folder and its id." ;;
    esac
    if [ ! -f "$folder/theme.json" ]; then
      fail "THEME_PLUGINS: themes/$id has no theme.json."
    fi
    plugin_ids="$plugin_ids${plugin_ids:+ }$id"
    plugins_json="$plugins_json${plugins_json:+, }\"$id\""
  done
fi

default_theme=${DEFAULT_THEME:-default}
valid_themes="$theme_ids${plugin_ids:+ $plugin_ids}"
case "$default_theme" in
  *[!a-z0-9-]*) fail "DEFAULT_THEME must be one of: $valid_themes (got \"$default_theme\")." ;;
esac
case " $valid_themes " in
  *" $default_theme "*) ;;
  *) fail "DEFAULT_THEME must be one of: $valid_themes (got \"$default_theme\")." ;;
esac

app_title=$(printf '%s' "${APP_TITLE:-}" | tr -d '\000-\037\177' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
if [ -z "$app_title" ]; then
  app_title=Jellymorph
fi

if [ "$lock_server" = true ] && [ -z "$jellyfin_url" ] && [ -z "$proxy_target" ]; then
  fail "LOCK_SERVER=true needs JELLYFIN_URL (or JELLYFIN_PROXY_TARGET)."
fi

proxy_path=""
if [ -n "$proxy_target" ]; then
  proxy_path=/jellyfin
fi

# Pictures kept in a volume (1.4.1): true (5g), false, or the most space to use, e.g. 10g or 500m.
# Only with the proxy: without it the browser loads pictures straight from Jellyfin.
image_cache=$(printf '%s' "${IMAGE_CACHE:-}" | tr 'A-Z' 'a-z')
case "$image_cache" in
  "" | false) image_cache="" ;;
  true) image_cache=5g ;;
  *)
    if ! printf '%s\n' "$image_cache" | grep -Eq '^[1-9][0-9]*[mg]$'; then
      fail "IMAGE_CACHE must be true, false or a size such as 10g or 500m (got \"${IMAGE_CACHE:-}\")."
    fi
    ;;
esac
if [ -n "$image_cache" ]; then
  if [ -z "$proxy_target" ] && [ "$setup" = false ]; then
    fail "IMAGE_CACHE needs a volume at /config or JELLYFIN_PROXY_TARGET: without the proxy the browser loads pictures straight from Jellyfin."
  fi
  if ! mkdir -p "$cache_dir/images" 2> /dev/null || [ ! -w "$cache_dir/images" ]; then
    fail "IMAGE_CACHE needs a writable folder at $cache_dir: mount a volume there (e.g. jellymorph-cache:/cache); a host folder must belong to the container's user (UID 101)."
  fi
fi

# Own style sheets: custom.css for every theme, <theme>.css for one. Found once at start; changes
# to these files apply on the next page load, new files after a restart.
custom_all=false
custom_themes=""
custom_found=""
if [ -d "$custom_dir" ]; then
  if [ -f "$custom_dir/custom.css" ]; then
    custom_all=true
    custom_found="custom.css"
  fi
  for id in $theme_ids; do
    if [ -f "$custom_dir/$id.css" ]; then
      custom_themes="$custom_themes${custom_themes:+, }\"$id\""
      custom_found="$custom_found${custom_found:+, }$id.css"
    fi
  done
fi

# Which servers the browser may talk to (docs/architecture.md §14). Demo mode and the proxy stay on
# the own origin; a locked server is exactly one origin; otherwise users may add any server.
if [ "$demo_mode" = true ]; then
  mode="demo"
  jellyfin_sources=""
  socket_sources=""
elif [ -n "$proxy_target" ]; then
  mode="proxy to $proxy_target"
  jellyfin_sources=""
  socket_sources=""
elif [ "$setup" = true ]; then
  mode="not chosen yet, open Jellymorph in a browser to enter its address"
  jellyfin_sources=""
  socket_sources=""
elif [ "$lock_server" = true ]; then
  mode="fixed server $jellyfin_url"
  jellyfin_sources=" $(origin_of "$jellyfin_url")"
  socket_sources=$(printf '%s' "$jellyfin_sources" | sed 's#http#ws#')
else
  mode="any server"
  jellyfin_sources=" https: http:"
  socket_sources=" wss: ws:"
fi

# Pictures offered by metadata providers (administration dialogs) load straight from the
# providers' sites: Jellyfin only returns their addresses and has no image proxy for them.
image_sources=" https:$jellyfin_sources"
if [ "$jellyfin_sources" = " https: http:" ]; then
  image_sources=$jellyfin_sources
fi

csp="default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'"
csp="$csp; img-src 'self' data: blob:$image_sources; media-src 'self' blob:$jellyfin_sources"
csp="$csp; connect-src 'self'$jellyfin_sources$socket_sources; worker-src 'self' blob:"
csp="$csp; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
csp="$csp; frame-ancestors 'none'"

permissions="fullscreen=(self), picture-in-picture=(self), autoplay=(self), screen-wake-lock=(self)"
permissions="$permissions, camera=(), microphone=(), geolocation=(), payment=(), usb=()"

# --- Write the runtime files -------------------------------------------------------------------

mkdir -p "$out_dir"

cat > "$out_dir/config.js" << EOF
window.__APP_CONFIG__ = {
  "jellyfinUrl": $(json_or_null "$jellyfin_url"),
  "lockServer": $lock_server,
  "proxyPath": $(json_or_null "$proxy_path"),
  "defaultTheme": $(json_string "$default_theme"),
  "appTitle": $(json_string "$app_title"),
  "demoMode": $demo_mode,
  "setup": $setup,
  "customCss": { "all": $custom_all, "themes": [$custom_themes] },
  "themePlugins": [$plugins_json]
};
EOF

# The app name in the web manifest follows APP_TITLE.
JM_TITLE_JSON=$(json_string "$app_title") awk '
  /^  "name": / { print "  \"name\": " ENVIRON["JM_TITLE_JSON"] ","; next }
  /^  "short_name": / { print "  \"short_name\": " ENVIRON["JM_TITLE_JSON"] ","; next }
  { print }
' "$html_dir/manifest.webmanifest" > "$out_dir/manifest.webmanifest"

cat > "$out_dir/headers.conf" << EOF
add_header Content-Security-Policy "$csp" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "$permissions" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
EOF

listen_ipv6=""
if [ -f /proc/net/if_inet6 ]; then
  listen_ipv6="listen [::]:8080 default_server;"
fi
JM_LISTEN_IPV6=$listen_ipv6 envsubst '${JM_LISTEN_IPV6}' \
  < "$template_dir/nginx.conf.template" > "$out_dir/site.conf"

if [ -n "$proxy_target" ]; then
  proxy_host=$(printf '%s' "$proxy_target" | sed -E 's#^https?://(\[[^]]*\]|[^:/]+).*$#\1#')
  resolver_directive=""
  # IP addresses need no resolver; host names are looked up per request. nginx does not read
  # /etc/resolv.conf itself, and zone-scoped IPv6 servers (fe80::1%eth0) are not supported.
  case "$proxy_host" in
    \[*\]) ;;
    *[!0-9.]*)
      servers=$(awk '$1 == "nameserver" && $2 !~ /%/ {
        server = $2
        if (server ~ /:/) server = "[" server "]"
        printf "%s%s", separator, server
        separator = " "
      }' /etc/resolv.conf 2> /dev/null || true)
      if [ -z "$servers" ]; then
        fail "JELLYFIN_PROXY_TARGET needs a DNS server in /etc/resolv.conf to resolve $proxy_host."
      fi
      resolver_directive="resolver $servers valid=10s; resolver_timeout 5s;"
      ;;
    *) ;;
  esac
  JM_PROXY_TARGET=$proxy_target JM_RESOLVER_DIRECTIVE=$resolver_directive \
    envsubst '${JM_PROXY_TARGET} ${JM_RESOLVER_DIRECTIVE}' \
    < "$template_dir/proxy.conf.template" > "$out_dir/proxy.conf"
  if [ -n "$image_cache" ]; then
    JM_PROXY_TARGET=$proxy_target JM_RESOLVER_DIRECTIVE=$resolver_directive \
      envsubst '${JM_PROXY_TARGET} ${JM_RESOLVER_DIRECTIVE}' \
      < "$template_dir/images.conf.template" >> "$out_dir/proxy.conf"
  fi
else
  : > "$out_dir/proxy.conf"
fi

if [ "$theme_plugins" = true ]; then
  cp "$template_dir/plugins.conf.template" "$out_dir/plugins.conf"
else
  : > "$out_dir/plugins.conf"
fi

if [ "$setup" = true ]; then
  mkdir -p "$out_dir/setup"
  cp "$template_dir/setup.conf.template" "$out_dir/setup.conf"
else
  : > "$out_dir/setup.conf"
fi

if [ -n "$image_cache" ]; then
  JM_CACHE_DIR=$cache_dir/images JM_CACHE_SIZE=$image_cache \
    envsubst '${JM_CACHE_DIR} ${JM_CACHE_SIZE}' \
    < "$template_dir/cache.conf.template" > "$out_dir/cache.conf"
else
  : > "$out_dir/cache.conf"
fi

log "server: $mode; default theme: $default_theme; title: $app_title"
log "own styles: ${custom_found:-none}"
if [ "$theme_plugins" = true ] && [ -n "$plugin_ids" ]; then
  log "plugin themes: $(printf "%s" "$plugin_ids" | sed "s/ /, /g")"
elif [ "$theme_plugins" = true ]; then
  log "plugin themes: none found in $custom_dir/themes"
else
  log "plugin themes: off"
fi
if [ -n "$image_cache" ]; then
  log "picture cache: up to $image_cache in $cache_dir"
else
  log "picture cache: off"
fi

# --- The server entered in the app --------------------------------------------------------------

# What is behind an address: ok, or the reason why not, named as in the app (ServerProblem).
probe() {
  info=$(wget -q -T 4 --no-check-certificate -O - "$1/System/Info/Public" 2> /dev/null \
    | head -c 4096 | tr -d '[:space:]') || true
  case "$info" in
    "") printf 'unreachable' ;;
    *'"ProductName":"JellyfinServer"'*)
      version=$(printf '%s' "$info" | sed -n 's/.*"Version":"\([0-9][0-9]*\.[0-9][0-9]*[0-9.]*\)".*/\1/p')
      case "$info" in
        *'"StartupWizardCompleted":false'*) printf 'setupIncomplete' ;;
        # Older than 10.10, the oldest version the app supports.
        *) case "$version" in
          [0-9].* | 10.[0-9] | 10.[0-9].*) printf 'unsupportedVersion %s' "$version" ;;
          *) printf 'ok' ;;
        esac ;;
      esac
      ;;
    *) printf 'notJellyfin' ;;
  esac
}

# The app reads /setup/status until it finds the number of its request there.
answer() {
  printf '{ "id": %s, "state": "%s", "version": "%s" }\n' "$1" "$2" "$3" > "$out_dir/setup/status.new"
  mv "$out_dir/setup/status.new" "$out_dir/setup/status"
}

# Writes the runtime files again and has nginx read them.
reload() {
  JELLYMORPH_RELOAD=true "$0" nginx -s reload
}

# Keeps the address and checks the way every request takes from now on: nginx looks names up
# itself and does not know /etc/hosts or search domains. An address it cannot use is taken back.
keep_server() {
  if printf '%s\n' "$1" > "$config_dir/server.new" && mv "$config_dir/server.new" "$config_dir/server" \
    && reload; then
    for _ in 1 2 3 4 5 6; do
      sleep 1
      if [ "$(probe http://127.0.0.1:8080/jellyfin)" = ok ]; then
        return 0
      fi
    done
  fi
  log "nginx cannot use $1; asking for the server again."
  rm -f "$config_dir/server.new" "$config_dir/server"
  reload || true
  return 1
}

# The app sends a number and the addresses to try, one per line. The first one with a Jellyfin
# server behind it is kept.
wait_for_server() {
  request=$out_dir/setup/request
  while sleep 1; do
    mv "$request" "$request.now" 2> /dev/null || continue
    result=invalidAddress
    {
      IFS= read -r id || true
      case "$id" in "" | *[!0-9]* | ?????????????????*) continue ;; esac
      tries=0
      while [ "$result" != ok ] && [ "$tries" -lt 5 ] && IFS= read -r line; do
        tries=$((tries + 1))
        address=$(read_url "The address" "$line" 2> /dev/null) || continue
        [ -n "$address" ] || continue
        found=$(probe "$address")
        # "No answer" on one port says less than what another one answered.
        if [ "$found" != unreachable ] || [ "$result" = invalidAddress ]; then
          result=$found
        fi
      done
    } < "$request.now"
    if [ "$result" = ok ]; then
      if keep_server "$address"; then
        answer "$id" ok ""
        return 0
      fi
      result=unreachable
    fi
    version=""
    case "$result" in *" "*) version=${result#* } ;; esac
    answer "$id" "${result%% *}" "$version"
  done
}

if [ "$setup" = true ] && [ "${JELLYMORPH_RELOAD:-}" != true ]; then
  rm -f "$out_dir"/setup/*
  wait_for_server &
fi

exec "$@"
