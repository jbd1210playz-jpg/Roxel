// Roxel and Roxel Studio for Windows: one window showing the live site. Both share one saved sign-in.
package main

import (
	"os"
	"path/filepath"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

const site = "https://roxel-ashy.vercel.app"

// build.sh changes these for Roxel Studio.
var title, page = "Roxel", "/home"

func message(text string) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString(title)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x30)
}

func main() {
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      filepath.Join(os.Getenv("LOCALAPPDATA"), "Roxel"),
		WindowOptions: webview2.WindowOptions{Title: title, Width: 1280, Height: 800, IconId: 1, Center: true},
	})
	if w == nil {
		message(title + " needs Microsoft Edge WebView2. Get it from microsoft.com/edge/webview2, then open this app again.")
		return
	}
	defer w.Destroy()
	// Tells the site this is the app, so games open here instead of the download page.
	w.Init(`document.cookie = "roxel_app=windows; path=/; max-age=31536000; samesite=lax; secure";`)
	w.SetSize(900, 600, webview2.HintMin)
	w.Navigate(site + page)
	w.Run()
}
