package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"net/http"
	"os"
	"os/signal"
	"time"

	"github.com/lesismal/fib"
	fibhttp "github.com/lesismal/fib/http"
	"github.com/lesismal/fib/websocket"
)

var (
	onDataFrame      = flag.Bool("UseOnDataFrame", false, "echo messages frame by frame using Fib's frame callback")
	errBeforeUpgrade = flag.Bool("error-before-upgrade", false, "return an error on upgrade with body")
)

type frameWriteState struct {
	fragmented bool
}

func echoFrame(c *websocket.Connection, opcode websocket.Opcode, fin bool, payload []byte) error {
	state, ok := c.Attachment().(*frameWriteState)
	if !ok {
		return errors.New("missing WebSocket frame state")
	}

	frame, err := websocket.MarshalFrame(opcode, payload)
	if err != nil {
		return err
	}
	frameOpcode := opcode
	if state.fragmented {
		frameOpcode = websocket.Continuation
	}
	frame[0] = byte(frameOpcode)
	if fin {
		frame[0] |= 0x80
	}

	if tunnel := c.Tunnel(); tunnel != nil {
		err = tunnel.Send(frame)
	} else if conn := c.NetConn(); conn != nil {
		err = conn.Send(frame)
	} else {
		err = errors.New("WebSocket connection has no writable transport")
	}
	if err != nil {
		return err
	}
	state.fragmented = !fin
	return nil
}

func newWebSocketHandler() *websocket.ServerHandler {
	handler := websocket.HandlerFuncs{
		Open: func(_ *websocket.Connection, r *http.Request) {
			fmt.Println("OnOpen:", r.RemoteAddr)
		},
		Message: func(c *websocket.Connection, opcode websocket.Opcode, data []byte) {
			_ = c.WriteMessage(opcode, data)
		},
		Close: func(c *websocket.Connection, code uint16, reason string, err error) {
			fmt.Println("OnClose:", code, reason, err)
		},
	}
	if *onDataFrame {
		handler.Frame = func(c *websocket.Connection, opcode websocket.Opcode, fin bool, data []byte) {
			if err := echoFrame(c, opcode, fin, data); err != nil {
				c.Abort(err)
			}
		}
	}
	return websocket.NewHandlerWithConfig(websocket.Config{Path: "/ws"}, handler)
}

func newHTTPHandler(ws *websocket.ServerHandler) *fibhttp.ServerHandler {
	return fibhttp.NewHandler(fibhttp.HandlerFunc(func(c *fibhttp.Context) {
		if c.Request.URL.Path != "/ws" {
			_ = c.Respond(http.StatusNotFound, "text/plain; charset=utf-8", []byte("404 page not found\n"))
			return
		}
		if *errBeforeUpgrade {
			_ = c.Respond(http.StatusForbidden, "text/plain; charset=utf-8", []byte("returning an error"))
			return
		}
		var attachment any
		if *onDataFrame {
			attachment = &frameWriteState{}
		}
		if _, err := ws.UpgradeWithAttachment(c, nil, attachment); err != nil {
			fmt.Fprintf(os.Stderr, "websocket upgrade failed: %v\n", err)
		}
	}))
}

func main() {
	flag.Parse()

	engine, err := fib.New(fib.DefaultConfig(), fib.Binding{
		Network: "tcp",
		Addr:    "localhost:8888",
		Handler: newHTTPHandler(newWebSocketHandler()),
	})
	if err != nil {
		fmt.Fprintf(os.Stderr, "fib.New failed: %v\n", err)
		os.Exit(1)
	}

	runErr := make(chan error, 1)
	go func() { runErr <- engine.Run() }()
	interrupt := make(chan os.Signal, 1)
	signal.Notify(interrupt, os.Interrupt)
	select {
	case <-interrupt:
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := engine.Shutdown(ctx); err != nil {
			fmt.Fprintf(os.Stderr, "fib.Shutdown failed: %v\n", err)
		}
		if err := <-runErr; err != nil {
			fmt.Fprintf(os.Stderr, "fib.Run failed: %v\n", err)
		}
	case err := <-runErr:
		if err != nil {
			fmt.Fprintf(os.Stderr, "fib.Run failed: %v\n", err)
			_ = engine.Close()
			os.Exit(1)
		}
	}
	signal.Stop(interrupt)
	if err := engine.Close(); err != nil {
		fmt.Fprintf(os.Stderr, "fib.Close failed: %v\n", err)
		os.Exit(1)
	}
}
