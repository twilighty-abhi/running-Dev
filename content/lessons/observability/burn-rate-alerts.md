---
title: Alert on how fast the budget burns, and check that it is still burning
summary: Build multi-window burn-rate alerts step by step, and know what each number buys.
level: design
minutes: 11
verified: 2026-12-31
applies: Prometheus 3.x
terms: [burn rate, multiwindow, alerting, recording rule]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: Your target is 99.9% over 30 days and 1.5% of requests are failing. What is the burn rate, and when would the whole budget be gone?
    options: ["1.5, in 20 days", "15, in 2 days", "150, in 5 hours", "15, in 15 days"]
    answer: 1
    why: The allowed error rate is 0.1%, so 1.5% is 15 times that. 30 days divided by 15 is 2 days.
  - q: A burn-rate rule needs both the 1 hour and the 5 minute error ratio to be high. What is the 5 minute condition for?
    options: ["To catch problems sooner than the 1 hour window can", "To clear the alert soon after the errors stop", "To ignore problems shorter than 5 minutes", "To reduce the cost of the query"]
    answer: 1
    why: The long window proves the problem is big enough to matter. It stays high for up to an hour after recovery. The short window shows whether it is still happening.
  - q: A team copies the 14.4 multiplier onto a service with a 90% target. What happens to that rule?
    options: ["It pages on every small blip in the traffic, because the target is loose", "It works, but more slowly", "It can never fire, because it needs more than 100% of requests to fail", "It fires only at night"]
    answer: 2
    why: 14.4 times a 10% allowance is 144% errors. The multipliers come from a budget share and a window, and need recomputing for unusual targets.
  - q: An alert uses a 1 minute window with "for 1h". Errors spike to 100% for 5 minutes in every 10. What happens?
    options: ["It pages after an hour", "It pages at once", "It never fires, while the budget drains", "It fires and clears every 10 minutes"]
    answer: 2
    why: Each quiet stretch resets the timer. The SRE Workbook shows this pattern spending 35% of a month's budget without one notification.
sources:
  - title: "Google SRE Workbook: Alerting on SLOs"
    url: https://sre.google/workbook/alerting-on-slos/
    note: The six approaches, the recommended windows and burn rates, low-traffic and extreme targets
  - title: "Prometheus: Recording rules"
    url: https://prometheus.io/docs/practices/rules/
    note: Naming rules and aggregating ratios correctly
  - title: "Prometheus: Alerting rules"
    url: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
    note: How the for clause and keep_firing_for behave
---
"Page if errors are above 1% for five minutes" is wrong in both directions. It wakes you for a blip that cost almost nothing, and it stays silent while a 0.5% failure eats the whole month.

The fix is to alert on **burn rate**: the error ratio divided by the ratio your target allows. At 99.9% the allowance is 0.1%, so 0.1% errors is a burn of 1 and lasts exactly the window. 1% errors is a burn of 10 and empties a 30-day budget in 3 days.

```predict
q: 99.9% over 30 days. Errors sit at 0.5% all day. A rule pages when errors exceed 2%. When do you hear about it?
options: ["Within the hour, from the 2% rule", "The next morning", "Never, though the budget is gone in 6 days"]
answer: 2
why: 0.5% is a burn of 5. 30 days divided by 5 is 6 days, and the threshold is never crossed.
```

## Six attempts, in the order they fail

The SRE Workbook judges each rule on precision (did the alert matter?), recall (did real trouble alert?), how fast it fires and how fast it stops. For 99.9%:

1. **Errors above 0.1% over 10 minutes.** Fast, and noisy: up to 144 alerts a day while still meeting the target.
2. **The same over 36 hours.** Precise, but keeps firing for 36 hours after you fix it, and is costly to query.
3. **A short window with `for: 1h`.** A full outage takes an hour to page and has by then spent 140% of the month. Do not use `for` as your noise filter.
4. **One burn-rate rule, 36x over 1 hour.** Good precision, but a steady 35x burn never alerts and empties the budget in 20.5 hours.
5. **Several burn rates.** Catches fast and slow, but long windows stay red long after recovery.
6. **Several burn rates, each with a long and a short window.** Recommended.

## The numbers

Pick how much budget may be gone before someone hears about it. The multiplier follows: `burn = share of budget x period / window`. For 2% in one hour of a 720 hour month, that is 0.02 x 720 / 1 = 14.4.

| Severity | Long window | Short window | Burn rate | Budget spent when it fires |
|---|---|---|---|---|
| Page | 1 hour | 5 minutes | 14.4 | 2% |
| Page | 6 hours | 30 minutes | 6 | 5% |
| Ticket | 3 days | 6 hours | 1 | 10% |

The short window is a twelfth of the long one. The Workbook calls these starting points. Its example rule file also adds a second ticket condition, 3x over 24 hours and 2 hours.

How long until the page? `long window x burn threshold x allowed ratio / actual ratio`, assuming a quiet period before.

| Errors | What fires first | After about |
|---|---|---|
| 100% | 14.4x page | 52 seconds, plus scrape and evaluation |
| 15% | 14.4x page | 6 minutes |
| 2% | 14.4x page | 43 minutes |
| 1% | 6x page | 3.6 hours |
| 0.5% | ticket | 14 hours |

Now try it. In the [burn-rate lab](/labs/burn-rate) set 2% errors for two hours and watch which rule fires, then make the trouble 10 minutes long and see what stays quiet. The lab uses the three rows above.

## The rule file

```yaml prometheus-rules title="slo-checkout.yml"
groups:
  - name: checkout-slo-ratios
    rules:
      - record: job:slo_errors_per_request:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{job="checkout",code=~"5.."}[5m]))
            / sum by (job) (rate(http_requests_total{job="checkout"}[5m]))
      - record: job:slo_errors_per_request:ratio_rate30m
        expr: sum by (job) (rate(http_requests_total{job="checkout",code=~"5.."}[30m])) / sum by (job) (rate(http_requests_total{job="checkout"}[30m]))
      - record: job:slo_errors_per_request:ratio_rate1h
        expr: sum by (job) (rate(http_requests_total{job="checkout",code=~"5.."}[1h])) / sum by (job) (rate(http_requests_total{job="checkout"}[1h]))
      - record: job:slo_errors_per_request:ratio_rate6h
        expr: sum by (job) (rate(http_requests_total{job="checkout",code=~"5.."}[6h])) / sum by (job) (rate(http_requests_total{job="checkout"}[6h]))
      - record: job:slo_errors_per_request:ratio_rate3d
        expr: sum by (job) (rate(http_requests_total{job="checkout",code=~"5.."}[3d])) / sum by (job) (rate(http_requests_total{job="checkout"}[3d]))
  - name: checkout-slo-alerts
    rules:
      - alert: CheckoutBudgetBurnFast
        expr: |
          (job:slo_errors_per_request:ratio_rate1h > 14.4 * 0.001
             and job:slo_errors_per_request:ratio_rate5m > 14.4 * 0.001)
          or (job:slo_errors_per_request:ratio_rate6h > 6 * 0.001
             and job:slo_errors_per_request:ratio_rate30m > 6 * 0.001)
        labels: {severity: page}
      - alert: CheckoutBudgetBurnSlow
        expr: |
          job:slo_errors_per_request:ratio_rate3d > 0.001
            and job:slo_errors_per_request:ratio_rate6h > 0.001
        labels: {severity: ticket}
```

Check it with `promtool check rules slo-checkout.yml`. A comparison against a series that does not exist is silent, so add an `absent()` alert on the request counter too.

```size
small: Do not build this. One probe that pages after a few failed checks is enough.
medium: The 14.4 and 6 page rules for your one or two most important journeys, and the ticket rule. Fifty lines of YAML.
large: Generate the rules from short SLO definitions so that every service gets the same windows. Do not let each team tune its own multipliers.
```

## Where it still bites

**Little traffic.** At 10 requests an hour, one failure is a 10% hourly error ratio, a burn of 100, and 13.9% of the month. (The Workbook prints 1,000 for this case. The sum is 0.1 / 0.001.) Send synthetic requests, group related services, retry in the client, or lower the target.

**Unusual targets.** At 90% a full outage spends only 1.4% of the budget in an hour, so the 2% page cannot fire. At 99.999% a full outage spends the month in 26 seconds, faster than any page. Only design helps there, such as releasing to 1% first.

**Other windows.** For 28 days the same budget shares give 13.4, 5.6 and 0.93.

## When to ignore this lesson

Causes with no symptom yet, such as a disk filling, still need their own alert. And if the service has so little traffic that the ratios are mostly noise, alert on counts of failed business events and read each one.
