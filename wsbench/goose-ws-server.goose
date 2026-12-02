import http from "github.com/kaitk/goose-http@v0.5.10";
import hash from "github.com/kaitk/goose-hash@v0.0.4";
import http.websocket;

struct State { ws: http::WebSocket = http::WebSocket { limit: 1 << 16, .. } }

thread_fn worker(cfg: http::Config) {
    let err = http::serve(cfg, State { .. }) { ev, st, out =>
        if ev.kind == http::REQUEST {
            http::ws_upgrade(ev.req, st.ws, out);
        } else {
            http::ws_read(ev, st.ws, out) { op, data, o => http::ws_send(o, op, data); };
        }
    };
    http::report(err);
}

fn main() {
    http::exit_on_error(http::stop_on_signals());
    http::run(http::Config { address: "127.0.0.1", port: 8888, max_conns: 10000, .. }, worker);
}
