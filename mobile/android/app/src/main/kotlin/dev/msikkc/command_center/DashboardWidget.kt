package dev.msikkc.command_center

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.View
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

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
        super.onAppWidgetOptionsChanged(context, manager, id, options)
        onUpdate(context, manager, intArrayOf(id), HomeWidgetPlugin.getData(context)) // setelah di-resize
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray, data: SharedPreferences) {
        val now = Calendar.getInstance()
        val minute = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

        // Jadwal khusus hanya berlaku di tanggalnya; selain itu pakai rutin.
        val special = if (data.getString("day_date", null) == today) data.getString("day_blocks", null) else null
        val all = blocks(special ?: data.getString("routine_blocks", null))
        val current = all.firstOrNull { since(it.start, minute) < since(it.start, it.end) }
        val next = all.filter { it !== current }.sortedBy { since(minute, it.start) }

        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.widget)
            // Posisi tegak: lebar = MIN_WIDTH, tinggi = MAX_HEIGHT (dp). Nol berarti belum diketahui.
            val options = manager.getAppWidgetOptions(id)
            val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 250
            val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 160
            val wide = width >= height * 1.3
            // Patokan dari HP aslinya: 3x2 = 263x164 dp, 2x2 = 168x164 dp.
            val scale = minOf(width / (if (wide) 260f else 165f), height / 164f).coerceIn(0.8f, 2.2f)
            val moneySize = (if (wide) 30 else 32) * scale
            val nowSize = 22 * scale
            val untilSize = (if (wide) 15 else 16) * scale
            val nextSize = (if (wide) 15 else 14) * scale
            val buttonSize = (if (wide) 16 else 18) * scale
            val show = data.getBoolean(SHOW_MONEY, false) // saldo tersembunyi sampai diminta
            val money = data.getString("money", null)
            // Widget sempit membuang "Rp" supaya angkanya tetap besar.
            val amount = if (money == null) "Buka app" else if (show) money else "Rp ••••••"
            val moneyText = if (wide || money == null) amount else amount.replace("Rp ", "")
            views.setTextViewText(R.id.widget_money, moneyText)
            views.setImageViewResource(R.id.widget_eye, if (show) R.drawable.ic_eye else R.drawable.ic_eye_off)
            val toggle = Intent(context, DashboardWidget::class.java).setAction(TOGGLE_MONEY)
            views.setOnClickPendingIntent(
                R.id.widget_eye,
                PendingIntent.getBroadcast(context, 0, toggle, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE),
            )
            views.setTextViewText(R.id.widget_now, current?.title ?: if (all.isEmpty()) "Belum ada jadwal" else "Sedang kosong")
            views.setTextViewText(R.id.widget_until, current?.let { "${clock(it.start)} sampai ${clock(it.end)}" } ?: "")

            // Huruf dalam dp supaya mengikuti besar widget, bukan pengaturan huruf sistem.
            fun size(view: Int, dp: Float) = views.setTextViewTextSize(view, TypedValue.COMPLEX_UNIT_DIP, dp)
            size(R.id.widget_money, minOf(moneySize, (width - 58) / (moneyText.length * 0.6f)))
            size(R.id.widget_now, nowSize)
            size(R.id.widget_until, untilSize)
            size(R.id.widget_next, nextSize)
            size(R.id.widget_record, buttonSize)
            size(R.id.widget_receipt, buttonSize)
            views.setTextViewText(R.id.widget_record, if (wide) "+ Catat" else "+")
            val pad = (8 * scale * context.resources.displayMetrics.density).toInt()
            views.setViewPadding(R.id.widget_record, 0, pad, 0, pad)
            views.setViewPadding(R.id.widget_receipt, 0, pad, 0, pad)

            // Sisa tinggi diisi blok berikutnya sebanyak yang muat.
            val used = 24 + (moneySize + nowSize + untilSize + buttonSize) * 1.25f + 16 * scale
            val lines = ((height - used + 2) / (nextSize * 1.25f)).toInt().coerceIn(0, 8)
            val upcoming = next.take(lines)
            views.setTextViewText(R.id.widget_next, upcoming.joinToString("\n") { "${clock(it.start)}  ${it.title}" })
            views.setInt(R.id.widget_next, "setMaxLines", maxOf(1, upcoming.size))
            views.setViewVisibility(R.id.widget_next, if (upcoming.isEmpty()) View.GONE else View.VISIBLE)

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

/** Pilihan awal 2x2; tampilannya sama-sama mengikuti ukuran. */
class DashboardWidgetSmall : DashboardWidget()
