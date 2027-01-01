package com.lumina.live2dwallpaper

import android.content.Context
import android.content.SharedPreferences

object WallpaperPrefs {
    private const val PREFS_NAME = "lumina_wallpaper_prefs"
    const val KEY_SETTINGS_JSON = "settings_json"

    fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveSettingsJson(context: Context, json: String) {
        prefs(context).edit().putString(KEY_SETTINGS_JSON, json).apply()
    }

    fun getSettingsJson(context: Context): String {
        return prefs(context).getString(KEY_SETTINGS_JSON, "") ?: ""
    }
}
