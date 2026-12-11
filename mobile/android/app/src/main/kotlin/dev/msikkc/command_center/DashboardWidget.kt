package dev.msikkc.command_center

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.widget.RemoteViews
import es.antonborri.home_widget.HomeWidgetLaunchIntent
import es.antonborri.home_widget.HomeWidgetProvider
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import org.json.JSONArray

/** Isi widget disiapkan app (lib/widget_sync.dart); blok "sekarang" dihitung di sini. */
class DashboardWidget : HomeWidgetProvider() {
    private class Block(val title: String, val start: Int, val end: Int)

    // Menit dari `from` ke `to`; blok boleh melewati tengah malam.
    private fun since(from: Int, to: Int) = (to - from + 1440) % 1440

    private fun clock(minute: Int) = String.format(Locale.US, "%02d:%02d", minute / 60 % 24, minute % 60)

    private fun blocks(json: String?): List<Block> {
        val array = JSONArray(json ?: "[]")
        return (0 until array.length()).map { array.getJSONObject(it) }
            .map { Block(it.getString("title"), it.getInt("startMin"), it.getInt("endMin")) }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray, data: SharedPreferences) {
        val now = Calendar.getInstance()
        val minute = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

        // Jadwal khusus hanya berlaku di tanggalnya; selain itu pakai rutin.
        val special = if (data.getString("day_date", null) == today) data.getString("day_blocks", null) else null
        val all = blocks(special ?: data.getString("routine_blocks", null))
        val current = all.firstOrNull { since(it.start, minute) < since(it.start, it.end) }
        val next = all.filter { it !== current }.sortedBy { since(minute, it.start) }.take(3)

        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.widget)
            views.setTextViewText(R.id.widget_money, data.getString("money", null) ?: "Buka app dulu")
            views.setTextViewText(R.id.widget_fetched, data.getString("fetched", null) ?: "")
            views.setTextViewText(R.id.widget_now, current?.title ?: if (all.isEmpty()) "Belum ada jadwal" else "Sedang kosong")
            views.setTextViewText(R.id.widget_until, current?.let { "${clock(it.start)} sampai ${clock(it.end)}" } ?: "")
            views.setTextViewText(R.id.widget_next, next.joinToString("\n") { "${clock(it.start)}  ${it.title}" })

            fun open(host: String) = HomeWidgetLaunchIntent.getActivity(
                context, MainActivity::class.java, Uri.parse("commandcenter://$host"),
            )
            views.setOnClickPendingIntent(R.id.widget_root, open("home"))
            views.setOnClickPendingIntent(R.id.widget_record, open("record"))
            views.setOnClickPendingIntent(R.id.widget_receipt, open("receipt"))
            manager.updateAppWidget(id, views)
        }
    }
}
