---
title: Buy the smallest lab that teaches the next thing
summary: Compare every tier by money, power, noise and what it teaches, then pick from the exercise you cannot do yet.
level: design
minutes: 10
verified: 2026-12-31
applies: Prices seen in late December 2026
terms: [home lab tiers, budget, power cost, INR, used hardware, price]
models: [smallest-version, numbers-before-opinions]
check:
  - q: You want to practise losing a whole machine while the service stays up. You own one laptop. What is the cheapest honest option?
    options: ["A bigger laptop", "Three small machines, after rehearsing with virtual machines", "One used rack server running many VMs", "A GPU desktop"]
    answer: 1
    why: Virtual machines on one host rehearse the commands, but the host is still one failure. A large server has the same flaw and costs far more to run.
  - q: A lab draws 40 W all day and electricity costs ₹8 a unit. What does a month cost?
    options: ["About ₹23", "About ₹235", "About ₹2,350", "About ₹9,600"]
    answer: 1
    why: 40 W x 730 hours is 29.2 kWh, and 29.2 x ₹8 is about ₹234.
  - q: Why are Indian prices in this course not converted from dollar prices?
    options: ["Exchange rates are secret", "Local listings differ from converted prices", "Indian shops price in dollars", "Power costs are included"]
    answer: 1
    why: Taxes, import duty, supply and the size of the used market all differ. A new Pi 5 or a used GPU does not cost the converted US price.
sources:
  - title: "Peira Labs: The US$150 homelab (August 2026)"
    url: https://peira.dev/articles/150-dollar-homelab-used-mini-pc/
    note: US used mini PC prices, and why to buy memory already fitted
  - title: "IndiaMART: refurbished ThinkCentre i5 8th gen, 16 GB"
    url: https://www.indiamart.com/proddetail/refurbished-16gb-lenovo-thinkcentre-i5-8th-gen-mini-pc-2856283371630.html
    note: ₹13,499 listing
  - title: "Amrkart: refurbished ThinkCentre M920q, 16 GB and 512 GB"
    url: https://amrkart.com/product/lenovo-thinkcentre-m920q-tiny/
    note: ₹26,119, ₹30,820 with GST, 12 month warranty
  - title: "Pricebefore: GMKtec N150 16 GB, 512 GB on Amazon.in"
    url: https://www.pricebefore.com/gmktec-mini-pc-intel-twin-lake-p1078173.html
    note: ₹34,299 on 30 December 2026
  - title: "FindMyChips: Raspberry Pi 5 8 GB in Indian stores"
    url: https://findmychips.com/part/raspberry-pi-5-8gb-1ddb6f
    note: About ₹20,000 to ₹23,700 with GST
  - title: "PiShop.us: Raspberry Pi 5 8 GB"
    url: https://www.pishop.us/product/raspberry-pi-5-8gb/
    note: US$175 board only
  - title: "Adafruit: Raspberry Pi 5 8 GB"
    url: https://www.adafruit.com/product/5813
    note: US$200 board only
  - title: "Flipkart: TP-Link 5 port smart switch"
    url: https://www.flipkart.com/tp-link-tl-sg105e-5-port-gigabit-easy-smart-network-switch/p/itm55326218ebd02
    note: ₹1,799, with an 8 port managed model shown at ₹2,711
  - title: "Price-history.in: TP-Link TL-SG105S-M2 on Amazon.in"
    url: https://price-history.in/product/tp-link-tl-sg105s-m2-5-d2fTpySj
    note: 5 port 2.5 GbE switch, ₹10,588 on 26 December
  - title: "PriceHistory.app: TP-Link TL-SG105-M2 on Amazon.com"
    url: https://pricehistory.app/p/tp-link-tl-sg105-m2-5-port-m1lVusmb
    note: US$69.99 on 29 December
  - title: "PrimeABGB: IronWolf 4 TB search"
    url: https://www.primeabgb.com/?s=ironwolf+4tb&post_type=product
    note: ₹22,225 for the 4 TB NAS drive
  - title: "Storage Disk Prices: 4 TB NAS drives (US)"
    url: https://storagediskprices.com/nas-hard-drive-4tb/
    note: About US$245 to US$310 for IronWolf and Red Plus, 29 December
  - title: "PC Studio: APC BX600C-IN UPS"
    url: https://pcstudio.in/?p=517111
    note: ₹3,900 including tax
  - title: "CDW: APC Back-UPS 600VA"
    url: https://www.cdw.com/product/apc-back-ups-600va-7-outlet-1-usb-battery-back-up-and-surge-protector/4170648
    note: US$92.99 list
  - title: "Computify: used RTX 3060 prices in India"
    url: https://beta.computify.in/blog/rtx-3060-second-hand-price-in-india
    note: ₹24,300 to ₹29,800
  - title: "TechEnclave: used RTX 3090 rates (October 2026)"
    url: https://techenclave.com/t/what-are-the-current-market-rates-for-used-rtx-3090/444047
    note: About ₹80,000 to ₹1.2 lakh, with scam warnings
  - title: "Can I Run Local: used GPU sales, 23 December 2026"
    url: https://dev.to/canirunlocal/used-gpu-prices-december-2026-what-12gb-16gb-and-24gb-cards-actually-sell-for-14a
    note: US median completed sales for the RTX 3060 and 3090
---
People buy a lab for the pictures and then use it for one container. Work the other way. Write down the next thing you cannot practise, and buy the least that makes it possible.

```predict
q: Which usually costs more over three years of running all day at ₹8 a unit, a 15 W mini PC or a 150 W lab with disks?
options: ["About the same", "The mini PC, by a little", "The 150 W lab, by roughly ₹28,000", "The 150 W lab, by roughly ₹3 lakh"]
answer: 2
why: The difference is 135 W. Over 26,280 hours that is about 3,550 kWh, or ₹28,000, before any cooling.
```

## The tiers

The [lab picker](/labs/choose-your-lab) uses these. Money is a rounded total for the usual build, power is a working average.

| Tier | Build | About | Average draw | Noise | Still missing |
|---|---|---|---|---|---|
| 0 | [The laptop you have](/learn/home-lab/start-with-your-laptop) | ₹0, US$0 | none extra | Silent | Real failure |
| 1 | [An old laptop or PC](/learn/home-lab/an-old-machine) | ₹4,000, US$50 | 20 W | Low | A second machine |
| 2 | [One used mini PC](/learn/home-lab/one-mini-pc) | ₹20,000, US$150 | 15 W | Very low | Surviving its death |
| 3 | [Three small machines](/learn/home-lab/three-nodes) | ₹70,000, US$450 | 40 W | Low | Network and site failure |
| 4 | [Storage and a real network](/learn/home-lab/storage-and-network) | ₹1.5 lakh, US$1,500 | 150 W | Medium | A second site |
| 5 | [Add a GPU](/learn/home-lab/gpu-lab) | ₹90,000, US$900 | 150 W | Medium to loud | A second GPU |
| 6 | [A rack](/learn/home-lab/racks) | ₹2 lakh, US$2,000 | 500 W | Loud | Peace and quiet |

One add-on goes with any tier: [a cheap rented server](/learn/home-lab/join-a-cheap-server) for a public address and a second site. It often teaches more than the next box.

## The power bill

```
kWh a month = average watts x 730 / 1000
cost a month = kWh a month x your tariff
```

At an assumed ₹8 or US$0.17 a unit, 15 W is about ₹90 or US$1.90, 40 W is ₹235 or US$5, 150 W is ₹875 or US$19, and 500 W is ₹2,900 or US$62. Indian domestic tariffs rise in slabs, so your lab is charged at your top slab. Read your own bill, and measure the draw with a plug-in meter.

## What things cost

These are asking prices seen in late December 2026, mostly online listings. Memory and storage were unusually expensive that year, and listings move weekly. Treat them as a range to start from.

| Item | India | United States |
|---|---|---|
| Used one-litre PC, i5 8th or 9th gen, 16 GB | ₹13,500 to ₹31,000 with tax and warranty | US$90 to 150 (August) |
| New N150 box, 16 GB and 512 GB | ₹34,000 | no current listing checked |
| Raspberry Pi 5 8 GB, board only | ₹20,000 to 23,700 | US$175 to 200 |
| Gigabit smart switch, 5 to 8 ports | ₹1,800 to 2,700 | not checked |
| 2.5 GbE switch, 5 ports | ₹10,600 | US$70 |
| NAS drive, 4 TB | ₹22,000 | US$245 to 310 |
| UPS, 600 VA | ₹3,900 | US$93 |
| Used RTX 3060 12 GB | ₹24,000 to 30,000 | US$357, median sale |
| Used RTX 3090 24 GB | ₹80,000 to 1.2 lakh | US$1,700, median sale |

Two buying rules follow. Buy machines with memory and SSD already fitted, because loose parts are now dear. And compare a Raspberry Pi with a used PC before you buy it: in India one bare 8 GB board can cost more than a refurbished mini PC with 16 GB.

For used parts, ask for the exact CPU model, the memory and disk in writing, the power adapter, a cleared BIOS password and a return window. Never pay a stranger in advance for a GPU.

```size
small: "Under ₹5,000 or US$50: tier 0 or 1. Spend it on an SSD for something in a drawer."
medium: "₹20,000 to 70,000, or US$150 to 450: one used mini PC first, then two more of the same when you want to kill one."
large: "₹1.5 lakh or US$1,500 and up: tier 4 or 5, but only for a named exercise. Rent the rare things."
```

Small, medium and large here mean your budget or need.

## Where it still bites

The tier totals hide choices. Three mini PCs with a year of warranty can cost ₹92,000, well above the ₹70,000 in the table, which assumes cheap refurbished units. Accessories, cables and a spare disk add up. Importing saves less than it appears once duty, tax and lost returns are counted.

## When to ignore the order

The tiers are not levels in a game. A data scientist may go from tier 0 to renting a GPU and never own a box. A network learner may need two old PCs and a managed switch long before Kubernetes. Follow the exercise, not the number.
