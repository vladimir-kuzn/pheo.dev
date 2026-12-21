---
title: "Why I Transferred pheo.dev from Reg.ru to Porkbun"
description: "The renewal price history of pheo.dev, a cost comparison between Reg.ru and Porkbun, and my experience transferring the domain while retaining DNS."
publishedAt: 2026-12-15
updatedAt: null
tags: [Domains, DNS, Infrastructure, TCO]
draft: false
translated: true
---

In December 2026, I completed the transfer of my personal domain, `pheo.dev`, from Reg.ru to Porkbun. The main reason was the annual renewal price, which had more than doubled over the preceding few years.

For a while, I paid little attention to this: the domain worked, DNS was managed through Cloudflare, and my interaction with the registrar was largely limited to paying for renewals. Another price increase, however, prompted me to reconsider whether staying with Reg.ru made economic sense.

## Renewal price history {#renewal-prices}

I compiled the renewal price history for my domain over the past few years.

| Date | Price | Change |
| --- | --- | --- |
| 1 March 2023 | RUB 2,148.90 | — |
| 1 March 2024 | RUB 3,393 | +57.9% |
| 27 December 2024 | RUB 4,095 | +20.7% |
| 1 March 2026 | RUB 4,586 | +12.0% |
| December 2026 | RUB 5,504 | +20.0% |

The last figure is the quoted price for the next renewal, not an actual payment. Each percentage measures the change from the preceding observation, not necessarily over a calendar year.

In less than four years, the cost of renewing the same domain name increased by **156.1%**.

Price increases are not unusual in themselves. Registry fees, exchange rates, registrar operating costs and other factors can all affect pricing.

As a customer, however, I am more interested in whether continuing to use a service makes economic sense when alternatives are available than in the reasons behind a particular price change.

## Choosing another registrar {#registrar}

When choosing a new registrar, I considered several criteria:

- transparent registration and renewal prices;
- support for the `.dev` top-level domain;
- the ability to use third-party nameservers;
- DNSSEC support;
- two-factor authentication;
- self-service domain management.

I ultimately chose [Porkbun](https://porkbun.com/), a US-based, ICANN-accredited domain registrar.

At the time of writing, its standard annual renewal price for a `.dev` domain is $12.87.

This is the regular renewal price, not a promotional rate for the first year of registration.

## Comparing costs {#cost-comparison}

For comparison, I converted Porkbun's prices to Russian rubles using an illustrative exchange rate of RUB 87 per US dollar.

| Period | Reg.ru | Porkbun |
| --- | --- | --- |
| One-year renewal | RUB 5,504 | ≈ RUB 1,120 |
| Three years | RUB 16,512 | ≈ RUB 3,359 |
| Five years | RUB 27,520 | ≈ RUB 5,598 |
| Ten years | RUB 55,040 | ≈ RUB 11,197 |

At this exchange rate, annual domain renewal costs decrease by approximately 80%.

These calculations assume unchanged prices and exchange rates and exclude possible payment fees and one-off transfer costs. They should not be treated as a precise forecast of future expenses.

Porkbun, like any commercial registrar, may revise its prices. Nevertheless, the current difference is large enough to justify transferring the domain now.

## Transferring the domain {#domain-transfer}

The transfer was relatively straightforward because my domain's DNS was already delegated to Cloudflare and did not depend on Reg.ru's infrastructure.

The process included the following steps:

1. Obtaining the authorization code (Auth Code) from the current registrar.
2. Initiating and paying for the transfer at Porkbun.
3. Confirming the domain transfer.
4. Checking that the existing nameservers were retained.
5. Configuring DNSSEC at the new registrar.
6. Checking that the website and email continued to work.

After completing the transfer, I also checked for the DS record in the parent zone through the public DNS resolvers operated by Cloudflare and Google.

```sh
dig @1.1.1.1 pheo.dev DS +short
dig @8.8.8.8 pheo.dev DS +short
```

Both resolvers returned the expected DS record.

The website and email continued to work. No changes to records in the Cloudflare DNS zone, hosting configuration or email provider settings were necessary.

This experience also reinforced the practical benefits of separating infrastructure across independent providers. The domain registrar, DNS provider, hosting provider and email service do not have to be the same company.

## Are there any drawbacks? {#drawbacks}

Using a foreign registrar comes with its own considerations.

First, there is exposure to exchange rate fluctuations and the availability of international payment methods. The latter can be a significant limitation for users in Russia.

The registrar's jurisdiction, terms of service and potential policy changes are also worth considering.

I therefore do not regard Porkbun as a universal alternative for everyone. Choosing a registrar involves not only price but also the long-term availability of its services.

In my case, the advantages outweighed the potential drawbacks.

## Conclusion {#conclusion}

The main lesson I took from this experience is the importance of periodically reviewing the cost of infrastructure services.

When registering a domain, it is easy to focus on the initial purchase price. For projects intended to last for years, however, total cost of ownership (TCO) matters much more.

The same principle applies to hosting, object storage, CDNs, email services and other infrastructure components.

A provider that made sense a few years ago may no longer be economically justified today.

In my case, changing registrars substantially reduced expected operating costs while preserving the existing infrastructure and domain functionality.

I intend to review renewal prices periodically with the new registrar as well.

## Sources {#sources}

- [Reg.ru — service pricing](https://www.reg.ru/company/prices/)
- [Porkbun — .dev domain pricing](https://porkbun.com/tld/dev)
- [Porkbun — how domain pricing works](https://kb.porkbun.com/article/266-how-does-domain-pricing-work)

Current prices are as of 15 December 2026. Historical Reg.ru renewal prices are based on my personal experience with the registrar.

This article is not sponsored and contains no affiliate links.
