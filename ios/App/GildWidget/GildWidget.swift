// Gild's widgets: what's left this pay period, on the Home Screen and the
// Lock Screen. The app writes a small summary (widget.json) into the App
// Group it shares with this extension each time the dashboard works the
// figures out (see src/widgets.js and WidgetsPlugin in AppDelegate.swift).
// The widget only reads it: nothing here leaves the phone, and it never sees
// a transaction, only the totals.
import WidgetKit
import SwiftUI
import UIKit
import CoreText

let appGroup = "group.com.felipe.financetracker"

struct Budget: Decodable {
    let name: String
    let spent: Double
    let budget: Double
}

struct Summary: Decodable {
    let left: Double
    let currency: String
    let locale: String
    let periodStart: String // YYYY-MM-DD
    let periodEnd: String // YYYY-MM-DD, the last day of the period
    let budgets: [Budget]
    let hideWhenLocked: Bool
    let labels: [String: String]
}

func loadSummary() -> Summary? {
    guard let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup),
          let data = try? Data(contentsOf: dir.appendingPathComponent("widget.json")) else { return nil }
    return try? JSONDecoder().decode(Summary.self, from: data)
}

// MARK: - Dates and money

private func day(_ iso: String) -> Date? {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f.date(from: iso)
}

struct Figures {
    let left: Double
    let daysLeft: Int // today counts, as on the dashboard
    let totalDays: Int
    let summary: Summary

    init?(_ s: Summary, on date: Date) {
        let cal = Calendar.current
        guard let start = day(s.periodStart), let end = day(s.periodEnd) else { return nil }
        let today = cal.startOfDay(for: date)
        let total = (cal.dateComponents([.day], from: start, to: end).day ?? 0) + 1
        let remaining = (cal.dateComponents([.day], from: today, to: end).day ?? -1) + 1
        // the period this summary is about has ended: wait for the app
        if remaining < 1 || total < 1 { return nil }
        left = s.left
        daysLeft = min(remaining, total)
        totalDays = total
        summary = s
    }

    var over: Bool { left < 0 }
    var perDay: Double { left / Double(max(daysLeft, 1)) }

    func money(_ v: Double) -> String {
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.currencyCode = summary.currency
        f.locale = Locale(identifier: summary.locale.replacingOccurrences(of: "-", with: "_"))
        f.maximumFractionDigits = 0
        f.minimumFractionDigits = 0
        return f.string(from: NSNumber(value: v)) ?? "\(Int(v.rounded()))"
    }

    func label(_ key: String, _ fallback: String, _ vars: [String: String] = [:]) -> String {
        var s = summary.labels[key] ?? fallback
        for (k, v) in vars { s = s.replacingOccurrences(of: "{\(k)}", with: v) }
        return s
    }

    // the period's last day, "18 Jan"
    var endText: String {
        guard let end = day(summary.periodEnd) else { return "" }
        let f = DateFormatter()
        f.locale = Locale(identifier: summary.locale.replacingOccurrences(of: "-", with: "_"))
        f.setLocalizedDateFormatFromTemplate("d MMM")
        return f.string(from: end)
    }

    var daysText: String { label(daysLeft == 1 ? "day" : "days", daysLeft == 1 ? "{n} day" : "{n} days", ["n": "\(daysLeft)"]) }
}

// MARK: - Look

extension Color {
    static let gildBg = Color(red: 14 / 255, green: 15 / 255, blue: 18 / 255)
    static let gold = Color(red: 201 / 255, green: 169 / 255, blue: 106 / 255)
    static let ink = Color(red: 237 / 255, green: 235 / 255, blue: 228 / 255)
    static let ink2 = Color(red: 237 / 255, green: 235 / 255, blue: 228 / 255).opacity(0.62)
    static let ink3 = Color(red: 237 / 255, green: 235 / 255, blue: 228 / 255).opacity(0.42)
    static let coral = Color(red: 219 / 255, green: 114 / 255, blue: 100 / 255)
}

// The two faces the app uses, set to a weight on their variable axis.
func gildFont(_ name: String, size: CGFloat, weight: CGFloat) -> Font {
    let wght = 0x7767_6874 // "wght"
    let desc = UIFontDescriptor(fontAttributes: [
        .name: name,
        UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): [wght: weight]
    ])
    return Font(UIFont(descriptor: desc, size: size))
}

func cinzel(_ size: CGFloat) -> Font { gildFont("Cinzel-Regular", size: size, weight: 600) }
func hanken(_ size: CGFloat, _ weight: CGFloat = 500) -> Font { gildFont("HankenGrotesk-Regular", size: size, weight: weight) }

// The dashboard's dial, small: one tick per day of the period. Days gone are
// faint, days left gold, today long.
struct Dial: View {
    let fig: Figures

    var body: some View {
        GeometryReader { geo in
            let size = min(geo.size.width, geo.size.height)
            let n = fig.totalDays
            let gone = n - fig.daysLeft
            ZStack {
                ForEach(0 ..< n, id: \.self) { i in
                    let isToday = i == gone
                    Capsule()
                        .fill(i < gone ? Color.ink.opacity(0.16) : (fig.over ? Color.coral : Color.gold))
                        .frame(width: size * 0.018, height: size * (isToday ? 0.1 : 0.065))
                        .offset(y: -size * (isToday ? 0.45 : 0.465))
                        .rotationEffect(.degrees(Double(i) / Double(n) * 360))
                }
            }
            .frame(width: size, height: size)
            .position(x: geo.size.width / 2, y: geo.size.height / 2)
        }
    }
}

struct DialFace: View {
    let fig: Figures
    let amountSize: CGFloat
    let showPerDay: Bool

    var body: some View {
        ZStack {
            Dial(fig: fig)
            VStack(spacing: 2) {
                Text(fig.label(fig.over ? "over" : "left", fig.over ? "Over" : "Left").uppercased())
                    .font(hanken(11, 700))
                    .tracking(1.6)
                    .foregroundStyle(Color.ink3)
                Text(fig.money(abs(fig.left)))
                    .font(cinzel(amountSize))
                    .foregroundStyle(fig.over ? Color.coral : Color.gold)
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                    .privacySensitive(fig.summary.hideWhenLocked)
                Text(showPerDay && !fig.over ? fig.label("aDay", "{amount} a day", ["amount": fig.money(fig.perDay)]) : fig.daysText)
                    .font(hanken(11))
                    .foregroundStyle(Color.ink2)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .privacySensitive(fig.summary.hideWhenLocked && showPerDay)
            }
            .padding(.horizontal, 14)
        }
    }
}

struct BudgetRow: View {
    let fig: Figures
    let b: Budget

    var body: some View {
        let share = b.budget > 0 ? min(b.spent / b.budget, 1) : 0
        let isOver = b.spent > b.budget
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(b.name).lineLimit(1)
                Spacer(minLength: 6)
                Text("\(fig.money(b.spent)) / \(fig.money(b.budget))")
                    .monospacedDigit()
                    .privacySensitive(fig.summary.hideWhenLocked)
            }
            .font(hanken(11))
            .foregroundStyle(Color.ink2)
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.ink.opacity(0.08))
                    Capsule().fill(isOver ? Color.coral : Color.gold).frame(width: geo.size.width * share)
                }
            }
            .frame(height: 4)
        }
    }
}

// MARK: - Timeline

struct Entry: TimelineEntry {
    let date: Date
    let summary: Summary?
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), summary: nil) }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), summary: loadSummary()))
    }

    // One entry now and one each midnight for a week, so the days left and
    // the amount a day stay right without the app. The app reloads it
    // whenever the figures change.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let s = loadSummary()
        let cal = Calendar.current
        var entries = [Entry(date: Date(), summary: s)]
        var next = cal.startOfDay(for: Date())
        for _ in 0 ..< 7 {
            next = cal.date(byAdding: .day, value: 1, to: next)!
            entries.append(Entry(date: next, summary: s))
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

// MARK: - Views

struct OpenGild: View {
    let family: WidgetFamily

    var body: some View {
        VStack(spacing: 6) {
            Text("GILD").font(cinzel(family == .accessoryRectangular ? 15 : 18)).tracking(4).foregroundStyle(Color.gold)
            if family != .accessoryCircular {
                Text("Open Gild to see what's left").font(hanken(11)).foregroundStyle(Color.ink2).multilineTextAlignment(.center)
            }
        }
    }
}

struct GildWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: Entry

    var body: some View {
        if let s = entry.summary, let fig = Figures(s, on: entry.date) {
            switch family {
            case .systemMedium:
                HStack(spacing: 14) {
                    DialFace(fig: fig, amountSize: 19, showPerDay: false)
                        .aspectRatio(1, contentMode: .fit)
                    if s.budgets.isEmpty {
                        // no budgets yet: the pace instead
                        VStack(alignment: .leading, spacing: 6) {
                            Text(fig.over ? fig.label("until", "Until {date}", ["date": fig.endText]) : fig.label("aDay", "{amount} a day", ["amount": fig.money(fig.perDay)]))
                                .font(hanken(17, 600))
                                .foregroundStyle(Color.ink)
                                .privacySensitive(s.hideWhenLocked && !fig.over)
                            Text(fig.label("noBudgets", "Set budgets in Gild to see them here."))
                                .font(hanken(11))
                                .foregroundStyle(Color.ink2)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        VStack(alignment: .leading, spacing: 9) {
                            ForEach(Array(s.budgets.prefix(3).enumerated()), id: \.offset) { _, b in
                                BudgetRow(fig: fig, b: b)
                            }
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            case .accessoryCircular:
                Gauge(value: Double(fig.daysLeft), in: 0 ... Double(max(fig.totalDays, 1))) {
                    Text("Gild")
                } currentValueLabel: {
                    VStack(spacing: -1) {
                        Text("\(fig.daysLeft)").font(.system(size: 17, weight: .bold)).monospacedDigit()
                        Text(fig.label("daysShort", "days")).font(.system(size: 8, weight: .semibold)).textCase(.uppercase)
                    }
                }
                .gaugeStyle(.accessoryCircularCapacity)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text(fig.label(fig.over ? "overLine" : "leftLine", fig.over ? "{amount} over" : "{amount} left", ["amount": fig.money(abs(fig.left))]))
                        .font(.system(size: 17, weight: .bold))
                        .privacySensitive(s.hideWhenLocked)
                    Text(fig.over ? "\(fig.daysText) · Gild" : "\(fig.label("aDay", "{amount} a day", ["amount": fig.money(fig.perDay)])) · Gild")
                        .font(.system(size: 13))
                        .foregroundStyle(.secondary)
                        .privacySensitive(s.hideWhenLocked)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            default:
                DialFace(fig: fig, amountSize: 22, showPerDay: true)
            }
        } else {
            OpenGild(family: family)
        }
    }
}

struct GildWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GildLeft", provider: Provider()) { entry in
            GildWidgetView(entry: entry)
                .containerBackground(for: .widget) { Color.gildBg }
        }
        .configurationDisplayName("What's left")
        .description("What's left this pay period, and how long it has to last.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct GildWidgets: WidgetBundle {
    var body: some Widget {
        GildWidget()
    }
}
