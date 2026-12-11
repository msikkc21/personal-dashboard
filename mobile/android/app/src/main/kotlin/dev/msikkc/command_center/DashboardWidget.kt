package dev.msikkc.command_center

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.widget.RemoteViews
import es.antonborri.home_widget.HomeWidgetLaunchIntent
import es.antonborri.home_widget.HomeWidgetPlugin
import es.antonborri.home_widget.HomeWidgetProvider
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import org.json.JSONArray

private const val TOGGLE_MONEY = "dev.msikkc.command_center.TOGGLE_MONEY"
private const val SHOW_MONEY = "show_money"

/** Isi widget disiapkan app (lib/widget_sync.dart); blok "sekarang" dihitung di sini. */
open class DashboardWidget : HomeWidgetProvider() {
    protected open val layout = R.layout.widget

    private class Block(val title: String, val start: Int, val end: Int)

    // Menit dari `from` ke `to`; blok boleh melewati tengah malam.
    private fun since(from: Int, to: Int) = (to - from + 1440) % 1440

    private fun clock(minute: Int) = String.format(Locale.US, "%02d:%02d", minute / 60 % 24, minute % 60)

    private fun blocks(json: String?): List<Block> {
        val array = JSONArray(json ?: "[]")
        return (0 until array.length()).map { array.getJSONObject(it) }
            .map { Block(it.getString("title"), it.getInt("startMin"), it.getInt("endMin")) }
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TOGGLE_MONEY) return super.onReceive(context, intent)
        val data = HomeWidgetPlugin.getData(context)
        data.edit().putBoolean(SHOW_MONEY, !data.getBoolean(SHOW_MONEY, false)).commit()
        // Dua ukuran widget berbagi pilihan yang sama.
        val manager = AppWidgetManager.getInstance(context)
        for (widget in listOf(DashboardWidget(), DashboardWidgetSmall())) {
            val ids = manager.getAppWidgetIds(ComponentName(context, widget.javaClass))
            widget.onUpdate(context, manager, ids, data)
        }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray, data: SharedPreferences) {
        val now = Calendar.getInstance()
        val minute = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

        // Jadwal khusus hanya berlaku di tanggalnya; selain itu pakai rutin.
        val special = if (data.getString("day_date", null) == today) data.getString("day_blocks", null) else null
        val all = blocks(special ?: data.getString("routine_blocks", null))
        val current = all.firstOrNull { since(it.start, minute) < since(it.start, it.end) }
        val next = all.filter { it !== current }.sortedBy { since(minute, it.start) }.take(2)

        for (id in ids) {
            val views = RemoteViews(context.packageName, layout)
            val show = data.getBoolean(SHOW_MONEY, false) // saldo tersembunyi sampai diminta
            val money = data.getString("money", null)
            views.setTextViewText(R.id.widget_money, if (money == null) "Buka app" else if (show) money else "Rp ••••••")
            views.setImageViewResource(R.id.widget_eye, if (show) R.drawable.ic_eye else R.drawable.ic_eye_off)
            val toggle = Intent(context, DashboardWidget::class.java).setAction(TOGGLE_MONEY)
            views.setOnClickPendingIntent(
                R.id.widget_eye,
                PendingIntent.getBroadcast(context, 0, toggle, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
            )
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

class DashboardWidgetSmall : DashboardWidget() {
    override val layout = R.layout.widget_small
}
