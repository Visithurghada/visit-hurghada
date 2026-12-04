import {
  buildCalendarMonth,
  classifyCalendarDate,
  getCalendarBounds,
  shiftCalendarMonth
} from "./booking-calendar";

import type {
  AvailabilityConfig,
  BookingPolicies,
  BookingMode
} from "./booking-availability";

interface CalendarOptions {
  root: HTMLElement;
  config: AvailabilityConfig;
  policies: BookingPolicies;
  lang: "en" | "de";
  getMode: () => BookingMode;
  getSelectedDate: () => string;
  onSelect: (date: string) => void;
}

export function createBookingCalendar(
  options: CalendarOptions
) {
  const {
    root,
    config,
    policies,
    lang,
    getMode,
    getSelectedDate,
    onSelect
  } = options;

  const de = lang === "de";
  const locale = de ? "de-DE" : "en-GB";

  const previous = root.querySelector<HTMLButtonElement>(
    "[data-calendar-prev]"
  )!;

  const next = root.querySelector<HTMLButtonElement>(
    "[data-calendar-next]"
  )!;

  const heading = root.querySelector<HTMLElement>(
    "[data-calendar-month]"
  )!;

  const grid = root.querySelector<HTMLElement>(
    "[data-calendar-days]"
  )!;

  const selection = root.querySelector<HTMLElement>(
    "[data-calendar-selection]"
  )!;

  let currentMonth =
    getCalendarBounds(policies).minimumMonth;

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    }).format(new Date(`${date}T12:00:00Z`));
  }

  function render() {
    const now = new Date();
    const bounds = getCalendarBounds(policies, now);

    if (currentMonth < bounds.minimumMonth) {
      currentMonth = bounds.minimumMonth;
    }

    if (currentMonth > bounds.maximumMonth) {
      currentMonth = bounds.maximumMonth;
    }

    const selected = getSelectedDate();

    const calendar = buildCalendarMonth(
      config,
      policies,
      getMode(),
      currentMonth,
      now
    );

    const monthLabel =
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }).format(
        new Date(`${currentMonth}-01T12:00:00Z`)
      );

    if (heading.textContent !== monthLabel) {
      heading.textContent = monthLabel;
    }

    previous.disabled = !calendar.canGoPrevious;
    next.disabled = !calendar.canGoNext;

    grid.replaceChildren();

    for (let i = 0; i < calendar.leadingDays; i++) {
      const spacer = document.createElement("span");
      spacer.setAttribute("aria-hidden", "true");
      grid.append(spacer);
    }

    for (const day of calendar.days) {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "calendar-day";
      button.textContent = String(day.day);
      button.dataset.date = day.date;
      button.dataset.status = day.status;
      button.disabled = !day.selectable;

      button.setAttribute(
        "aria-pressed",
        String(selected === day.date)
      );

      const statusLabel = {
        scheduled: de ? "Geplant" : "Scheduled",
        inquiry: de ? "Auf Anfrage" : "On request",
        unavailable: de
          ? "Nicht verfügbar"
          : "Unavailable"
      }[day.status];

      button.setAttribute(
        "aria-label",
        `${formatDate(day.date)} — ${statusLabel}`
      );

      button.title = statusLabel;

      button.addEventListener("click", () => {
        const latest = classifyCalendarDate(
          config,
          policies,
          getMode(),
          day.date
        );

        if (!latest.selectable) {
          render();
          return;
        }

        onSelect(day.date);
        render();

        grid.querySelector<HTMLButtonElement>(
          `[data-date="${day.date}"]`
        )?.focus();
      });

      grid.append(button);
    }

    const selectionLabel = selected
      ? formatDate(selected)
      : de
        ? "Kein Datum ausgewählt"
        : "No date selected";

    if (selection.textContent !== selectionLabel) {
      selection.textContent = selectionLabel;
    }
  }

  grid.addEventListener("keydown", (event) => {

    const target = event.target;

    if (!(target instanceof HTMLButtonElement)) return;
    if (!target.matches(".calendar-day")) return;

    const supportedKeys = [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End"
    ];

    if (!supportedKeys.includes(event.key)) return;

    const buttons = Array.from(
      grid.querySelectorAll<HTMLButtonElement>(
        ".calendar-day"
      )
    );

    const selectable = buttons.filter(
      button => !button.disabled
    );

    if (!selectable.length) return;

    event.preventDefault();

    if (event.key === "Home") {
      selectable[0]?.focus();
      return;
    }

    if (event.key === "End") {
      selectable[selectable.length - 1]?.focus();
      return;
    }

    const index = buttons.indexOf(target);

    if (index < 0) return;

    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7
    };

    const offset = offsets[event.key];

    let candidate = index + offset;

    while (
      candidate >= 0 &&
      candidate < buttons.length
    ) {
      const button = buttons[candidate];

      if (!button.disabled) {
        button.focus();
        return;
      }

      candidate += offset;
    }
  });

  previous.addEventListener("click", () => {
    const bounds = getCalendarBounds(policies);

    if (currentMonth > bounds.minimumMonth) {
      currentMonth = shiftCalendarMonth(
        currentMonth,
        -1
      );

      render();
    }
  });

  next.addEventListener("click", () => {
    const bounds = getCalendarBounds(policies);

    if (currentMonth < bounds.maximumMonth) {
      currentMonth = shiftCalendarMonth(
        currentMonth,
        1
      );

      render();
    }
  });

  function refresh() {
    const selected = getSelectedDate();

    if (selected) {
      const result = classifyCalendarDate(
        config,
        policies,
        getMode(),
        selected
      );

      if (!result.selectable) {
        onSelect("");
      }
    }

    render();
  }

  refresh();

  return {
    refresh,
    render
  };
}
