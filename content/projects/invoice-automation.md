---
title: Invoice reading pilot
kind: client
client: northwind
domains: [财务]
stage: 试用
start: 2026-11-10
due: 2027-01-31
folder: "~/Documents/Work/Northwind/invoice-pilot"
resources: [pilot-faq, api-notes, roi-sheet]
milestones:
  - { id: pilot-start, title: Pilot starts, date: 2026-12-08, type: 其他, status: 完成, result: 3 users on the pilot }
  - { id: pilot-review, title: Pilot review, date: 2027-01-12, type: 复盘 }
roi:
  baseline:
    volume_per_month: { value: 1200, unit: invoices, source: 客户提供 }
    minutes_per_unit: { value: 4, unit: min, source: 客户提供 }
  target:
    minutes_per_unit: { value: 1, unit: min, source: 估算 }
  test:
    accuracy: { value: 96, unit: '%', source: 实测 }
    samples: { value: 50, unit: invoices, source: 实测 }
---

## 需求
Read supplier invoices and fill the finance spreadsheet.

## 数据与集成
Invoices arrive as PDF by email.
