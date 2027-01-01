package com.lumina.live2dwallpaper

import android.annotation.SuppressLint
import android.app.Presentation
import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import kotlin.math.hypot

class LuminaWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = LuminaEngine()

    inner class LuminaEngine : Engine(), SharedPreferences.OnSharedPreferenceChangeListener {
        private val mainHandler = Handler(Looper.getMainLooper())
        private var virtualDisplay: VirtualDisplay? = null
        private var presentation: Presentation? = null
        private var webView: WebView? = null
        private var surfaceWidth = 0
        private var surfaceHeight = 0
        private var pageLoaded = false
        private var isVisible = false

        private var downX = 0f
        private var downY = 0f
        private var downTime = 0L
        private var lastTapTime = 0L
        private var lastMoveForwardTime = 0L

        private val assetLoader by lazy {
            WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(applicationContext))
                .build()
        }

        override fun onCreate(surfaceHolder: SurfaceHolder?) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(true)
            WallpaperPrefs.prefs(applicationContext).registerOnSharedPreferenceChangeListener(this)
        }

        override fun onSurfaceChanged(
            holder: SurfaceHolder,
            format: Int,
            width: Int,
            height: Int
        ) {
            super.onSurfaceChanged(holder, format, width, height)
            if (width <= 0 || height <= 0) return
            if (width == surfaceWidth && height == surfaceHeight && virtualDisplay != null) return
            surfaceWidth = width
            surfaceHeight = height
            mainHandler.post {
                setupVirtualDisplay(holder, width, height)
            }
        }

        override fun onVisibilityChanged(visible: Boolean) {
            super.onVisibilityChanged(visible)
            isVisible = visible
            mainHandler.post {
                val wv = webView ?: return@post
                if (visible) {
                    wv.onResume()
                    wv.resumeTimers()
                    applySavedSettingsToWebView()
                    if (pageLoaded) {
                        wv.evaluateJavascript("window.__luminaWake && window.__luminaWake();", null)
                    }
                } else {
                    wv.onPause()
                }
            }
        }

        override fun onTouchEvent(event: MotionEvent) {
            super.onTouchEvent(event)
            if (surfaceWidth <= 0 || surfaceHeight <= 0 || !pageLoaded) return

            val nx = (event.x / surfaceWidth.toFloat()).coerceIn(0f, 1f)
            val ny = (event.y / surfaceHeight.toFloat()).coerceIn(0f, 1f)

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = event.x
                    downY = event.y
                    downTime = System.currentTimeMillis()
                    forwardTouch("down", nx, ny)
                }

                MotionEvent.ACTION_MOVE -> {
                    val now = System.currentTimeMillis()
                    if (now - lastMoveForwardTime >= 32L) {
                        lastMoveForwardTime = now
                        forwardTouch("move", nx, ny)
                    }
                }

                MotionEvent.ACTION_UP -> {
                    val dist = hypot((event.x - downX).toDouble(), (event.y - downY).toDouble())
                    val elapsed = System.currentTimeMillis() - downTime
                    if (dist < 32.0 && elapsed < 320L) {
                        val now = System.currentTimeMillis()
                        val isDouble = (now - lastTapTime) < 360L
                        lastTapTime = if (isDouble) 0L else now
                        forwardTouch(if (isDouble) "doubletap" else "tap", nx, ny)
                    }
                }
            }
        }

        override fun onSharedPreferenceChanged(sharedPreferences: SharedPreferences?, key: String?) {
            if (key == WallpaperPrefs.KEY_SETTINGS_JSON) {
                mainHandler.post { applySavedSettingsToWebView() }
            }
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            super.onSurfaceDestroyed(holder)
            mainHandler.post { teardownVirtualDisplay() }
        }

        override fun onDestroy() {
            WallpaperPrefs.prefs(applicationContext)
                .unregisterOnSharedPreferenceChangeListener(this)
            mainHandler.post { teardownVirtualDisplay() }
            super.onDestroy()
        }

        @SuppressLint("SetJavaScriptEnabled")
        private fun setupVirtualDisplay(holder: SurfaceHolder, width: Int, height: Int) {
            teardownVirtualDisplay()

            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            val densityDpi = resources.displayMetrics.densityDpi
            val vd = dm.createVirtualDisplay(
                "LuminaLiveWallpaper",
                width,
                height,
                densityDpi,
                holder.surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY
            ) ?: return

            virtualDisplay = vd
            val pres = Presentation(applicationContext, vd.display)
            presentation = pres

            val wv = WebView(pres.context).apply {
                layoutParams = FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                setBackgroundColor(Color.parseColor("#0F172A"))
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    cacheMode = WebSettings.LOAD_DEFAULT
                    allowFileAccess = false
                    allowContentAccess = false
                    mediaPlaybackRequiresUserGesture = false
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        return assetLoader.shouldInterceptRequest(request.url)
                    }

                    override fun onPageFinished(view: WebView, url: String) {
                        pageLoaded = true
                        applySavedSettingsToWebView()
                    }
                }
            }

            webView = wv
            val root = FrameLayout(pres.context).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                addView(wv)
            }
            pres.setContentView(root)
            pres.show()

            pageLoaded = false
            wv.loadUrl("https://appassets.androidplatform.net/assets/www/index.html?wallpaper=1&native=1")
            if (!isVisible) {
                wv.onPause()
            }
        }

        private fun applySavedSettingsToWebView() {
            val wv = webView ?: return
            if (!pageLoaded) return
            val json = WallpaperPrefs.getSettingsJson(applicationContext)
            if (json.isBlank()) return
            val quoted = JSONObject.quote(json)
            wv.evaluateJavascript(
                "window.__luminaApplyConfig && window.__luminaApplyConfig($quoted);",
                null
            )
        }

        private fun forwardTouch(type: String, nx: Float, ny: Float) {
            mainHandler.post {
                val wv = webView ?: return@post
                if (!pageLoaded) return@post
                wv.evaluateJavascript(
                    "window.__luminaTouch && window.__luminaTouch('$type', $nx, $ny);",
                    null
                )
            }
        }

        private fun teardownVirtualDisplay() {
            pageLoaded = false
            webView?.let { wv ->
                try {
                    wv.onPause()
                    wv.stopLoading()
                    (wv.parent as? ViewGroup)?.removeView(wv)
                    wv.destroy()
                } catch (_: Throwable) {
                }
            }
            webView = null

            presentation?.let { pres ->
                try {
                    pres.dismiss()
                } catch (_: Throwable) {
                }
            }
            presentation = null

            virtualDisplay?.let { vd ->
                try {
                    vd.release()
                } catch (_: Throwable) {
                }
            }
            virtualDisplay = null
            surfaceWidth = 0
            surfaceHeight = 0
        }
    }
}
