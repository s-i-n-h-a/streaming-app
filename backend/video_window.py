"""macOS video surface for libVLC. Cocoa objects live on the main thread."""
import ctypes
import signal
from threading import Thread

import objc
from AppKit import (
    NSApplication, NSApplicationActivationPolicyRegular, NSBackingStoreBuffered,
    NSView, NSWindow, NSWindowStyleMaskClosable, NSWindowStyleMaskMiniaturizable,
    NSWindowStyleMaskResizable, NSWindowStyleMaskTitled,
)
from Foundation import NSObject, NSOperationQueue


class WindowDelegate(NSObject):
    def initWithPlayer_(self, player):
        self = objc.super(WindowDelegate, self).init()
        if self is not None:
            self.player = player
        return self

    def windowShouldClose_(self, window):
        # Closing the window pauses video; the browser can resume or close it.
        self.player.set_pause(1)
        window.orderOut_(None)
        return False


class VideoWindow:
    def __init__(self, player):
        self.player = player
        self.app = NSApplication.sharedApplication()
        self.app.setActivationPolicy_(NSApplicationActivationPolicyRegular)
        style = (NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                 NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable)
        self.window = NSWindow.alloc().initWithContentRect_styleMask_backing_defer_(
            ((0, 0), (960, 540)), style, NSBackingStoreBuffered, False)
        self.window.setTitle_('Streaming prototype — video')
        self.window.setReleasedWhenClosed_(False)
        self.window.center()
        self.view = NSView.alloc().initWithFrame_(((0, 0), (960, 540)))
        self.window.setContentView_(self.view)
        self.delegate = WindowDelegate.alloc().initWithPlayer_(player)
        self.window.setDelegate_(self.delegate)
        # libVLC needs the native NSView pointer, not a Python object or window ID.
        self.player.set_nsobject(ctypes.c_void_p(objc.pyobjc_id(self.view)))

    def show(self):
        def display():
            self.window.makeKeyAndOrderFront_(None)
            self.app.activateIgnoringOtherApps_(True)
        NSOperationQueue.mainQueue().addOperationWithBlock_(display)

    def hide(self):
        NSOperationQueue.mainQueue().addOperationWithBlock_(lambda: self.window.orderOut_(None))

    def run(self, server):
        # Cocoa's event loop must remain on the main thread; Flask runs beside it.
        signal.signal(signal.SIGINT, signal.SIG_DFL)
        Thread(target=server, daemon=True).start()
        self.app.run()
