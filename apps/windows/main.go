// Roxel for Windows: one window showing the live site, with its own saved sign-in.
package main

import (
	"os"
	"path/filepath"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

const site = "https://roxel-ashy.vercel.app/home"

func message(text string) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("Roxel")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x30)
}

func main() {
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      filepath.Join(os.Getenv("LOCALAPPDATA"), "Roxel"),
		WindowOptions: webview2.WindowOptions{Title: "Roxel", Width: 1280, Height: 800, IconId: 1, Center: true},
	})
	if w == nil {
		message("Roxel needs Microsoft Edge WebView2. Get it from microsoft.com/edge/webview2, then open Roxel again.")
		return
	}
	defer w.Destroy()
	w.SetSize(900, 600, webview2.HintMin)
	w.Navigate(site)
	w.Run()
}
