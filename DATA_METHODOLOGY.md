# Austin's Shifting Ground — Data Methodology & Sources

> **Last updated:** November 22, 2026
> **Purpose:** Comprehensive reference for all data sources, calculations, and assumptions. For anyone asking "where did these numbers come from?"

---

## How to Read This Document

**Short on time?** [METHODOLOGY_AT_A_GLANCE.md](METHODOLOGY_AT_A_GLANCE.md) shows every formula on one page, each with the data behind its terms. This document gives the reasons and the limits.

This document is organized from raw inputs (§1–2) through calculations (§3–6) to known limitations (§10). If you want to verify a specific number on screen, start with the section matching the view you're looking at: Map View (§4), Compare View (§5), or Triage View (§6). If you want to understand how the map's displacement stages are decided, start at §3. If you want to know what data we don't have, skip to §10. If you want to know which formulas come from published research and which are this site's own, go to §12.

---

## Table of Contents

1. [Primary Data Sources](#1-primary-data-sources)
2. [Data Coverage Summary](#2-data-coverage-summary)
3. [Displacement Stages (Map Colors)](#3-displacement-stages-map-colors)
4. [Map View — Calculations & Data](#4-map-view)
5. [Compare View — Calculations & Data](#5-compare-view)
6. [Triage View: Three Lenses on the Stages](#6-triage-view-three-lenses-on-the-stages)
7. [Neighborhood Aggregation Method](#7-neighborhood-aggregation)
8. [Inflation Adjustment (CPI)](#8-inflation-adjustment)
9. [Data Normalization Pipeline](#9-data-normalization-pipeline)
10. [Known Limitations](#10-known-limitations)
11. [Source Attributions](#11-source-attributions)
12. [Where the Formulas Come From](#12-where-the-formulas-come-from)

---

## 1. Primary Data Sources

### 1.1 Census & ACS Data (Demographics, Property, Socioeconomic)

Three audited JSON files in `data/phase1_output/` are the single source of truth:

| File | Rows | Regions | Years | Primary Sources |
|------|------|---------|-------|-----------------|
| `audited_demographics_normalized.json` | 1,541 | 269 | 2000–2024 | U.S. Census Decennial (2000, 2010, 2020), American Community Survey 5-year estimates (2006–2010, 2011–2015, 2016–2020, 2020–2024) |
| `audited_property_normalized.json` | 1,052 | 269 | 2010–2024 | Census/ACS (home values, rent, housing units, vacancy), City of Austin Construction Permits (new permits, commercial sqft) |
| `audited_socioeconomic_normalized.json` | 1,052 | 269 | 2010–2024 | Census/ACS (income, poverty, unemployment, Gini, SNAP participation), BASTA Austin (eviction filing rates, 2014-2025) |

**Important:** All data comes from observed Census, ACS, and administrative records. Intermediate years (e.g., 2005) are linearly interpolated from adjacent anchor years and flagged with `INTERPOLATED` audit flag.

**Historical coverage:** Pre-2020 data was first backfilled with `fill_census_gaps_v2.py` and `fill_demographic_history.py`. Current coverage: 246 regions at 2000 and 2005, 256 at 2010/2015, 269 at 2020 and at 2024 (268 for demographics in 2024: the airport tract has no residents). The regions missing at 2000 are tracts with no 2000 tract to draw from.

**Rebuilt November 2026 (`npm run build:history`, `scripts/rebuild_census_history.mjs`):** population, race shares and owner share for 2000, 2010 and 2015, and rent burden for 2010 and 2015, are now taken straight from the census tables and allocated onto 2020 tract boundaries; 2005 is re-interpolated from them. The rebuild corrected four faults in the earlier backfill:

| Fault | Effect | Rows corrected |
|-------|--------|----------------|
| 2000 and 2010 owner share read from table H003 (occupied vs vacant) or from the mortgaged-owner cell alone, instead of table H004 (owner vs renter) | Renter share wrong: tract 8.03 showed 10% renters in 2000; the census count is 52% | 79 tracts in 2000 and 225 in 2010 moved by more than 5 points |
| Tracts split after 2000 or 2010 carried the parent tract's whole population | Earlier populations overstated, which inflated "fell from N to M residents" counts | 120 tracts in 2000, 91 in 2010 and 91 in 2015 moved by more than 10% |
| 177 of the 2000 rows used estimated, not counted, non-Hispanic race figures; whole-number 2000 tracts (7, 11, 12 …) were matched to the wrong tract | Black + Hispanic share off by more than 5 points | 8 tracts in 2000 |
| 2015 rent burden mixed two definitions: 149 tracts used "30% or more of income", 94 used "50% or more" | 2015 scores not comparable between tracts | 157 tracts moved by more than 5 points |

Rows whose 2020 tract has the same boundary as the earlier tract are exact counts. Rows allocated from earlier tracts are flagged `ALLOCATED_FROM_EARLIER_TRACTS` and are estimates: a tract split from a larger one inherits the larger tract's shares and a part of its population.

**Survey figures rebuilt November 2026 (`npm run build:history`, `scripts/rebuild_acs_history.mjs`):** every other census figure in the 2010 and 2015 rows is now taken from the survey's own tables (ACS 2006–2010 and ACS 2011–2015) and carried onto 2020 tract boundaries in the same way. That is median age, foreign-born, bachelor's or higher and 65 and over in the demographics file; home value, rent, homes and vacancy in the property file; household income, poverty, unemployment, the Gini index and SNAP in the socioeconomic file. The 2006–2010 survey does not publish the unemployment table (B23025), so 2010 has no unemployment figure. The 2020 rows, which the survey published on today's boundaries, were checked field by field against ACS 2016–2020 and changed only where they differed.

Most of the first backfill's figures were right. A tract cut from one larger tract keeps that tract's shares and medians, which is what the backfill had given it: for income, home value, rent, poverty and vacancy, between 240 and 254 of the 257 rows in each year already held the survey's figure. What was wrong:

| Fault | Effect | Rows corrected |
|-------|--------|----------------|
| A tract split after 2010 carried its parent tract's whole count of homes | Tract 24.47 showed 2,125 homes in 2010; its part of the parent, by land, is 427 | 105 tracts in 2010 and 104 in 2015 moved by more than 2% |
| The 2015 eviction rate divided filings by those homes | Too low in split tracts: their median was 1.45 filings a year per 100 renter households, against 2.53 where the boundary had not changed | 87 tracts moved by more than a quarter of a point; 2 now have no rate |
| Three tracts held another tract's figures | Tract 6.05 was cut from 2010 tract 6.03, a student area west of the university. The file gave it a 2010 household income of $116,007 and a poverty rate of 2%; the survey's figures for tract 6.03 are $6,737 and 84%. Tracts 19.22 and 19.23, both cut from tract 19.01, held two different sets of figures | Every survey field in 3 tracts, both years |
| Five tracts drawn from more than one earlier tract held the figures of one of them, or a blend that was never rounded | Tract 22.19 is two 2010 tracts joined. It showed 688 homes in 2010; the two held 1,374 | Tracts 1.02, 20.03, 22.19, 24.51 and 357 |
| Three values that are not census figures | A median home value of $938 (2010) and $1,383 (2015) in tract 454, and a monthly rent of $3 in tract 333 (2015). The survey reports no median in those places | 3 values removed |
| SNAP participation missing or wrong | No figure in 96 tracts in 2010, 96 in 2015 and 27 in 2020. A figure more than a point from census table B22003 in 1, 2 and 7 tracts | 229 figures |
| No survey figures in the 2010 demographics rows of 158 tracts; no share aged 65 and over in any 2010 row or in 98 of the 2015 rows | Those tracts' foreign-born and bachelor's figures began in 2015 | Filled from the tables |

Two figures rest on the corrected ones and were recomputed. The yearly change in home value is the change in the median since the survey five years earlier, divided by five; it moved by more than a quarter of a point in 5 tracts in 2015 and 9 in 2020. The 2015 eviction rates are described below.

**The 2020 rows passed.** Apart from SNAP and that yearly change, every figure in every 2020 row matched ACS 2016–2020.

**How a median is carried.** A median cannot be allocated. A tract cut from one earlier tract keeps that tract's median. A tract drawn from several takes their average, weighted by what each contributes: residents for median age, owner homes for home value, renter homes for rent, households for household income and the Gini index (§12.4).

**The 2015 eviction rate where the boundary changed.** BASTA's filings are on 2020 boundaries, but the 2011–2015 survey counted renter households on 2010 boundaries. For the 104 tracts whose boundary changed, renter households are estimated: the count of the earlier tract or tracts is shared among today's tracts cut from them, in proportion to the renter households each had in the 2016–2020 survey. The rate is the tract's own filings for 2014 and 2015, per year, divided by that estimate. Where the boundary did not change, the survey's own count is used. Two other ways were tried and fitted later years worse (§12.4).

**Still estimates.** These rows are flagged `ALLOCATED_FROM_EARLIER_TRACTS` in all three files. In a tract cut from a larger one, the counts of residents and homes are its share of the larger tract by land area, and land is a rough guide to where people live (§10). Twelve tracts have no 2010 or 2015 row at all, and 2010 rent burden is still empty in 161 tracts; both are on the to-do list.

**Latest survey replaced November 2026 (`npm run build:latest`, `scripts/build_latest_acs.mjs`):** the rows for the latest survey, until then ACS 2019–2023 (filed under 2023), were replaced with ACS 2020–2024 (filed under 2024), which the Census Bureau published on January 29, 2026. The site keeps one row per survey period and does not hold both: the two surveys share four of their five years of interviews, so they are not independent readings. The replaced rows remain in the repository's history.

- Every census field uses the definition the earlier rows used. Before writing anything the script was run on the 2019–2023 release and compared with the rows already in the files: every field matched in every tract except SNAP participation, where 27 tracts had no figure and 10 held a figure that did not match census table B22003. The 2024 rows take SNAP from B22003 for every tract.
- `pct_home_value_change_yoy` is the change in median home value since the 2016–2020 survey divided by the four years between the two surveys' end years (a simple rate, not compounded), as before.
- `eviction_filing_rate` uses BASTA filings for 2020–2024 (§11) and renter households estimated from this release.
- `new_construction_permits` and `commercial_sqft` are not census figures. They are carried over unchanged from the replaced rows (City permits issued from 2023 to March 2026). No view on the site shows them.

A newer release is a one-line change: `LATEST_ACS` in `scripts/lib/census.mjs`, then `npm run build:latest` and `npm run build:stages`. The app reads the latest year from the generated data (`LATEST_YEAR` in `data/constants.js`).

**Geography:** 269 census tracts covering the Austin-Round Rock MSA, mapped to the 2020 Census tract boundaries. Earlier tracts are mapped with the Census Bureau's tract relationship files: 2000→2010 by the share of the 2000 tract's population (for people) or housing units (for homes), 2010→2020 by land area, the only measure that file carries. Business locations geocoded to building-level precision via Google Maps Geocoding API.

**Definitions used in every year:** *owner share* is owner-occupied homes divided by occupied homes; renter share is the remainder. *Rent burden* is the share of renters paying **50% or more** of household income on rent (ACS table B25070). That is the federal "severe" burden line, not the more common 30% line.

### 1.2 Cultural & Business Data

| Dataset | Entries | Source | Last Updated |
|---------|---------|--------|-------------|
| Legacy Businesses (operating) | 45 | Preservation Austin community survey, public records, field verification | Feb 2026; corrected Nov 2026 (see below) |
| Legacy Businesses (closed) | 68 | Same as above + closure records, news archives | Feb 2026; corrected and added to Nov 2026 (see below) |
| Preservation Austin Grants | 72 | Preservation Austin annual reports (2016–2025) | Feb 2026 |
| PA Merit Awards | 53 | Preservation Austin's Preservation Merit Awards (2022–2026) | Nov 2026 |
| PA Legacy Business Month | 43 | Preservation Austin's Legacy Business Month (2023–2026) | Nov 2026 |
| PA Advocacy Milestones | 15 | Preservation Austin's published announcements | Dec 2026 |
| Music/Nightlife Venues | 20 snapshots | Austin Music Census, SXSW venue data, Red River Cultural District records | Mar 2026 |
| City permits (map layer, §4.4) | 215,895 new-construction and demolition building permits and 75,685 home remodel and addition permits, 1990 to Dec 12, 2026, as counts per tract | City of Austin Issued Construction Permits (dataset `3syk-w9eu`) | Dec 2026 |
| Planned light rail (Phase 1) | 1 branched line (9.7 miles as drawn), 15 stations | Austin Transit Partnership's public map layers: "Light Rail Route" (edited Jul 2026) and "Light Rail Stations (Phase 1)" (edited Oct 2026) | Nov 2026 |

**Business data coverage note:** The 113 tracked businesses (45 operating + 68 closed) are concentrated in East Austin, South Lamar, and downtown — areas where Preservation Austin and community partners have conducted inventories. 226 of the 269 tracts have no tracked business. This reflects survey coverage, not an absence of culturally significant businesses. The Triage view (§6) shows tracked-business counts for reference; none of its group rules depends on them.

**Records corrected November 2026.** A check of the hand-compiled layers against their sources found these errors; each fix cites the page it rests on.

| Record | Was | Now | Source |
|--------|-----|-----|--------|
| El Azteca, 2600 E 7th St | Listed as operating | Closed 2016 | CultureMap Austin, Aug 16, 2016 (updated: "will shutter on Thursday, September 29"), austin.culturemap.com/news/restaurants-bars/08-16-16-el-azteca-restaurant-east-seventh-closing |
| Empire Control Room & Garage, 606 E 7th St | Listed as operating | Closed 2026 | Austin Chronicle, Jul 21, 2026 (operator evicted from the Garage; locked out of the Control Room since April for unpaid rent); KUT, Sep 8, 2026 ("permanently closed over the summer") |
| South Congress Books | On both the operating and the closed list | Closed list only (see the second pass, below, for its dates) | Community Impact, Dec 16, 2024 |
| Buford Tower (2025 merit award) | Pinned on the UT campus | 201 W Cesar Chavez St, downtown | Address and coordinates: Wikipedia "Buford Tower"; OpenStreetMap |
| Paredes Middle School | Missing from the school closures layer | Added, closed 2026 | KUT, Jul 31, 2026 (7–2 board vote); Texas Tribune, Sep 24, 2026 (state approval in August) |
| Oak Springs Elementary | "Possible future reopening after renovation" | Students at Blackshear until January 2028, then a new Oak Springs building; the Blackshear campus closes | Austin Chronicle, Apr 9, 2026 |
| Light rail overlay | Four colored lines that matched neither the 2020 plan nor the current one | The Phase 1 route and stations as Austin Transit Partnership publishes them (`npm run build:rail`) | ATP map layers, above; schedule (construction 2027, first trains 2033): KUT, Jul 24, 2026 |
| Two tipping-point entries | Named the 2020 plan's Orange Line on East Riverside and its Blue Line on North Lamar | Blue Line (Riverside), Orange Line (North Lamar), as the 2020 plan had them | Austin Chronicle, Sep 25, 2020 |

**Preservation Austin's 2026 listings added November 2026.** Twenty-five entries, each from a page Preservation Austin published:

- The twelve 2026 Preservation Merit Awards (preservationaustin.org/news/2026-pmas).
- The ten 2026 Legacy Business Month businesses (preservationaustin.org/programs/legacy-business-month; street addresses from CultureMap Austin, Oct 5, 2026).
- Three City landmark designations it announced: the Hill-Thompson House (Council, May 28, 2026), the Goins-Versea-Nitschke House and Bethany Cemetery (both Aug 27, 2026).

Preservation Austin publishes no addresses for award sites, so each award's place comes from somewhere else, and the entry is only as exact as that source:

| Award | Placed at | Source of the place |
|-------|-----------|---------------------|
| Spectre Offices | 701 E 6th St | Texas Department of Licensing and Regulation project record "Spectre Office" (the record names the building's owner and designer, not the award's recipient) |
| Cosmic Saltillo | 1300 E 4th St | The operator's own site |
| Haynes-Delashwah House | 1209 Rosewood Ave | Texas Historical Commission Atlas, National Register record |
| McDermott Carriage House | 4801 La Crosse Ave | The Wildflower Center's own page; the pin is the Center's address, not the building's spot in the grounds |
| Texas French Bread | 2900 Rio Grande St | The bakery's own site |
| Pathways at Rosewood Courts | 1141 Chicon St | City of Austin Housing release, Nov 14, 2026. A state record files the same project at 2001 Rosewood Ave; the pin marks the complex |
| Moore/Andersson Compound | 2102 Quarry Rd | The Charles Moore Foundation's own page |
| Save the Good Stuff | 3908 Avenue B | The store's own site |
| Swede Hill House (a private home) | A point on East 14th Street | Only the street is public (the name of Preservation Austin's own photo file). No address was looked up |
| Starling House (a private home) | Not drawn | No public page names its location |
| Cultural Currents (Red River Cultural District) | The middle of the district | An award to a district, not a building |
| Emily Little, FAIA | Citywide (not counted toward any tract) | An award to a person |

Addresses were turned into coordinates with the Census Bureau's public geocoder. It put two addresses on the wrong side of Congress Avenue (201 W Cesar Chavez St and 701 E 6th St); those two points come from OpenStreetMap. Paredes Middle School's point is also OpenStreetMap's, which was about 1 km from the geocoder's.

**Two 2025 milestones added and one reworded, December 2026.** Each rests on a page Preservation Austin published.

- **Whitehall Cooperative, 2500 Nueces St.** City Council designated it a City landmark on October 9, 2025; Preservation Austin wrote in support (preservationaustin.org/news/austin-city-council-designates-whitehall-cooperative-as-a-historic-landmark, dated Oct 10, 2025; The Daily Texan, Oct 20, 2025). The point is the Census Bureau geocoder's for that address.
- **Senate Bill 2639.** The bill would have required cities to pay damages to owners who do not consent to historic designation. The Senate passed it on May 15, 2025, and its last action is "left pending in committee" in the House on May 22 (Texas Legislature Online, bill history). Preservation Austin's page on the bill says it died (preservationaustin.org/news/protect-historic-preservation-sb2639). The record is filed as statewide, so it is not counted toward any tract.
- **McFarland-McBee House, 3805 Red River St.** The record said Preservation Austin "moves into" the house in 2025. No page gives a move-in date. Its releases call the house its headquarters by October 31, 2025 (preservationaustin.org/news/preservation-texas-honor-award), and the grand opening was held on March 10, 2026 (preservationaustin.org/news/celebrating-the-grand-opening-of-the-mcfarland-mcbee-house, dated Mar 17, 2026). The record keeps the year 2025 and now says what those pages say.

The Whitehall listing changes no count in the Equity lens (§6.3) or in the radius table (§12.4): every scored tract near it already had a nearer listing.

Not corrected, and still open: 23 of the 45 operating businesses have no report of closing but were not confirmed open.

**Business locations and tracts checked November 2026.** A business counts toward the census tract named in its record (`region_id`). A check found that 50 of the 106 records then in the file named a tract their own map dot was not in, and that 37 records had no street address, only a street name or an area. Their dots were approximate, and in five places unrelated businesses shared one point.

- **Records with a street address (69).** Each address was sent to the Census Bureau's public geocoder, which returns a point and the 2020 census tract for it. Where the record's tract and the dot disagreed (34 records), the geocoder's tract matched the dot every time, so the record was refiled under that tract. The dots did not move.
- **Records without a street address (37).** An address was looked for in published sources. For 24 it was found on a page that names the business at that address (table below); the dot and the tract now come from that address. The Rainey Street cluster was refiled under the tract Rainey Street is in.
- **Records still on a placeholder dot (13).** No address, or no trace of the business, was found for Evan's Barbershop, Erwin Center Barber Shop, Mrs. Johnson's Donuts, Tamale House East (original), Holly Neighborhood Assoc. HQ, Baby Acapulco's (S Lamar), Club 801 and Taqueria Chapala; three records are clusters, not single businesses (Kealing Jr. High area businesses, Rainey Street bungalow businesses, Fiesta Gardens area tiendas); and two records give an address that does not match what was found (Saigon Le Vendeur, Asia Market). Tamale House East and Club 801 were still filed under a tract their dot is not in. (The second pass, below, placed Taqueria Chapala, Saigon Le Vendeur, Asia Market and the original Tamale House. Nine records remain on a placeholder dot, all marked unverified, and Club 801 is the one still filed under a tract its dot is not in.) Nine of them (the first six businesses named and the three clusters) are kept and marked `unverified: true`: the map popup, the story card and search say that no published source was found for the record.

In all, 55 records changed tract and 24 dots moved. The largest changes: census tract 8.03 (Chestnut) went from 15 tracked businesses to 6, tract 9.01 from 9 to 6, and tract 8.04 from 1 to 5, because East 11th Street businesses had been filed one tract too far north. 41 of the 269 tracts then had a tracked business (39 before).

| Business | Address now used | Page that states it |
|----------|------------------|---------------------|
| Downs Field | 2816 E 12th St | Wikipedia, "Downs Field" |
| Mt. Olive Baptist Church | 1800 E 11th St | Texas Historical Commission Atlas, marker 5507015031 |
| Weather Up | 1808 E Cesar Chavez St | Community Impact, Aug 25, 2019 |
| Old Thousand (Burnet) | 4805 Burnet Rd | Community Impact, "Old Thousand restaurant to close on Burnet Road" |
| Nubian Queen Lola's | 1815 Rosewood Ave | Austin Chronicle restaurant listing |
| Gene's Po-Boys | 1209 E 11th St | Austin Chronicle review, Sep 22, 2000 |
| El Gallo Restaurant | 2910 S Congress Ave | Austin Chronicle, "Austin Landmarks on the Menu" |
| Jumpolin Piñata Store | 1401 E Cesar Chavez St | Austin Chronicle, "Sign of the Times" |
| Las Cazuelas | 1701 E Cesar Chavez St | Austin Chronicle restaurant review |
| Armadillo World Headquarters | 525½ Barton Springs Rd | Wikipedia, "Armadillo World Headquarters" |
| Las Manitas Avenue Cafe | 211 Congress Ave | Austin Chronicle, Mar 7, 2008 |
| Magnolia Cafe (Lake Austin) | 2304 Lake Austin Blvd | Community Impact, May 29, 2020 |
| Star Seeds Cafe | 3101 N I-35 | Community Impact, Nov 19, 2019 |
| Player's | 300 W Martin Luther King Jr Blvd | Community Impact, Nov 24, 2014 |
| Vulcan Video | 4411 Russell Dr (its last store) | Community Impact, Jul 1, 2019 |
| Ruby's BBQ | 512 W 29th St | Patch, "Ruby's BBQ Near UT Austin Set To Close" |
| Holiday House | 2425 Exposition Blvd | Austin Chronicle, "Second Helpings" |
| Fran's Hamburgers | 1822 S Congress Ave | Austin Chronicle, "Second Helpings" |
| South Congress Books | 1608 S Congress Ave | Community Impact, "South Congress Books to move to Kerbey Lane" |
| Trudy's Tex-Mex (North Star) | 8820 Burnet Rd | Community Impact, "Trudy's announces closure of North Austin location" |
| Koriente | 621 E 7th St | CultureMap Austin, "Koriente closure 2025" |
| DipDipDip Tatsu-Ya | 7301 Burnet Rd | Community Impact, Aug 15, 2025 |
| Baby Acapulco (Barton Springs) | 1628 Barton Springs Rd | CultureMap Austin, "Baby Acapulco closed Barton Springs" |
| Sunny's Backyard | 3526 E 7th St | Community Impact, Feb 13, 2024 |

The geocoder does not match frontage-road addresses, so Star Seeds Cafe's point is OpenStreetMap's entry for 3101 North Interstate 35. Three dots moved to another part of town because the old placeholder was on the wrong street: El Gallo (it was on South Congress, not East Cesar Chavez), Fran's Hamburgers (drawn on Cameron Road; the record's 2013 closing is the South Congress store) and Koriente (downtown, not East Austin). The same search found closing years and other details in several closed-business records that contradict the sources; those are listed in `TODO.md` and have not been changed.

**Second pass over the business records (November 2026).** A search of published sources for each record that had no street address turned up details that contradicted the file. Each was then checked on the page itself and corrected. Three records changed list, and one record that mixed three restaurants was split.

| Record | Was | Now | Source |
|--------|-----|-----|--------|
| El Gallo Restaurant | Founded 1954, closed 2014, "rent increase / redevelopment" | Opened 1957. Last day January 29, 2017; management cited rising prices and the taxes on property the family owned. St. Edward's University said in October 2017 it would buy the site; in February 2025 the City's housing finance corporation was authorized to buy it for affordable housing | CultureMap Austin, Jan 25, 2017; Community Impact, Oct 18, 2017; Austin Housing Finance Corporation agenda, Feb 13, 2025 |
| Gene's Po-Boys | Founded 2001, closed 2020, "rent increase / COVID" | Open by spring 2000. Closed about 2009, shown as "about 2009": the only dated account is a personal blog post of June 2009, and Hillside Farmacy restored the building in 2011. Reason not recorded | Austin Chronicle review, Sep 2000; Austin Chronicle, Oct 17, 2019; hillsidefarmacy.com |
| Nubian Queen Lola's | Founded 2000, closed 2014, "rent increase / redevelopment" | Opened about 2004. The owner set her last day for April 18, 2017 and planned to reopen in Taylor; no rent increase or redevelopment was reported | eastsideatx.com, Apr 14, 2017 |
| Las Cazuelas | On the closed list, "closed 2016" | Operating, and moved to the operating list. The opening year was not found, so it is shown as "since at least 2005" | City of Austin food inspection scores (inspected Feb 13, Jun 12 and Sep 4, 2025); Austin Chronicle review, Jun 24, 2005 |
| "Tamale House East (original)" | One record: "E 1st St", founded 1958, closed 2014, "redevelopment" | Two records. The original Tamale House at First and Congress opened in 1959 and was sold to developers in the 1980s (in 1988 by one account). Tamale House No. 3, 5003 Airport Blvd, ran from 1977 until its owner died in 2014. Tamale House East, 1707 E 6th St, opened in 2012 and is operating; it is on neither list | Austin Chronicle, May 18, 2012; Apr 18, 2014; May 1 and May 5, 2014; City inspection scores (Aug 22, 2026) |
| South Congress Books | Closed 2025 | Left South Congress on January 8, 2023, "priced out" in the owner's words, and moved to Kerbey Lane; that store closed in January 2025 | Community Impact, Jan 6, 2023 and Dec 16, 2024 |
| Sunny's Backyard | Founded 2010; cause "gentrification" | Opened early 2021. Closed after a farewell show on November 22, 2025; no reason was given | Austin Chronicle, Feb 3, 2021 and Nov 14, 2025 |
| Fran's Hamburgers | Cause "food quality decline; founder retirement" | Closed in April 2013 when a more expensive lease was not renewed; the building was demolished in January 2015 for a Torchy's Tacos | Austin Chronicle, Jun 13, 2014; Spectrum News, Jan 21, 2015 |
| Star Seeds Cafe | No mention of its other name | Went back to its first name, Stars Cafe, in 2019; closed November 10, 2024 for the expansion of I-35 | Community Impact, Nov 19, 2019 and Nov 21, 2024; CultureMap Austin, Oct 16, 2024 |
| Vulcan Video | Cause "continuous rent increases forcing relocations" | Closed for good in April 2020; its farewell named high rent, online video and the coronavirus. Earlier stores on 29th Street and on Elizabeth Street (to 2016) are named in the record | Community Impact, Apr 8, 2020; Austin Chronicle, Apr 7, 2020 and Jul 13, 2016 |
| Mt. Olive Baptist Church | Founded 1888 | Organized March 3, 1889 | Texas Historical Commission Atlas, marker 5507015031 |
| Yard Dog Art Gallery | "Closed permanently", cause "rent increase" | Moved at the end of December 2019 to 916 Springdale Rd, where it is open in 2026. Its announcement gave no reason beyond joining a larger arts community | yarddog.com, Dec 5, 2019 and its 2026 pages |
| Uncommon Objects | "Priced out by skyrocketing SoCo commercial rent" | Left on October 17, 2017 after a new owner bought the building; open at 1602 Fortview Rd in 2026 | Community Impact, Sep 22, 2017; FOX 7, Oct 18, 2017; uncommonobjects.com |
| I Luv Video | Founded 1985 | Founded 1984. The closing was announced on September 1, 2020 after the landlord sold the property. Its collection reopened in July 2023 as the nonprofit We Luv Video, 100 E North Loop Blvd | Community Impact, Sep 21, 2019 and Sep 2, 2020; FOX 7, Sep 2, 2020; Austin Chronicle, Jul 28, 2023 |
| Saigon Le Vendeur | "8650 Spicewood Springs area", founded 1990, "North Austin" | 2601 E 7th St. A food truck at 2404 E 7th St for about a decade, in a restaurant across the street since November 2023 | Austin Chronicle, Nov 28, 2023; The Daily Texan, Dec 7, 2018 |
| Victory Grill | "Nonprofit", "intermittent programming" | Reopened in 2024 as Victory East, a restaurant and venue | Austin Chronicle, Jul 23, 2024; Austin FC community page, 2026 |
| Taqueria Chapala | On the operating list, "William Cannon area", founded 1998 | On the closed list at 2101 E Cesar Chavez St: opened July 1, 1997; closed September 27, 2026 when the landlords declined to renew the lease; reopened at 2448 S 1st St on November 3, 2026. No William Cannon site was found | Community Impact, Sep 28, 2026 (updated Nov 4) |
| Pueblo Viejo | "2600 E Cesar Chavez" | 2410 E Riverside Dr, its restaurant. It began as a taco trailer on the east side in 2010 and was never traced to the old address | puebloviejoaustin.com; City inspection scores (Nov 17, 2025) |
| Breed & Co. | Founded 1977, "family-owned" | Founded 1970 by Truman Breed; sold in 2015 and again in 2024, to Westlake Ace Hardware. It keeps its name | Westlake Ace Hardware release, Jul 29, 2024 |
| Asia Market | On the operating list, founded 1985 | On the closed list, shown as closed "2021 or later". Its own site last posted in March 2021 (curbside service only) and a 2026 listing shows it closed; no report of the closing was found. At 8650 Spicewood Springs Rd #115 by 2006; no source for 1985 | asiamarketeatery.com; Austin Chronicle, Dec 1, 2006; Restaurantji listing |
| Cheer Up Charlies | Checked after a report that it had been sold | No change. A sale announced on October 14, 2025 was rescinded three weeks later and the owners remain | Austin Chronicle, Nov 4, 2025 |

Three small fields carry what the sources can and cannot say. `estLabel` and `closedLabel` replace the year with wording such as "at least 2005" or "about 2009" wherever the year is shown; the numeric year still places the dot on the time slider. `moved: true` marks a closed-list record whose business left that address and carries on elsewhere; the map says "Left this address in 2017" instead of "Closed 2017". Five records carry it: Uncommon Objects, Yard Dog, South Congress Books, the Hideout Theatre and Taqueria Chapala.

Not opened, and not relied on: two Austinot pages, and the Statesman and Yelp pages behind several details. Where a detail rested only on those, it was left out.

**Rule for adding a closed business (adopted November 2026).** A closed business is added when it was locally owned, had been open at least 20 years in Austin, and its closing was reported by a named news source. A long-running location that closes while the business carries on elsewhere counts, and the record says where it went. The lists were compiled before there was a rule, so they also hold places that were open only a few years; those entries were not removed and are listed in `TODO.md` for review.

Six 2026 closures were added under the rule. Three others reported in the press were left out because they fall short of 20 years: Vince Young Steakhouse (15 years), Marlow (about 3) and the Feels So Good storefront.

| Business | Open | Closed | Source |
|----------|------|--------|--------|
| Lammes Candies, 5330 Airport Blvd | Family-owned since 1885 | Final days July 30 and 31, 2026 | CultureMap Austin, Apr 27 and Jul 30, 2026 |
| Wheatsville Co-op, 3101 Guadalupe St | 45 years on Guadalupe | October 25, 2026; the South Lamar store stays open | KUT, Oct 27, 2026; CultureMap Austin, Oct 12, 2026; address: Austin Chronicle |
| Hoover's Cooking, 2002 Manor Rd | 1998 | May 31, 2026; the owner retired | CultureMap Austin, Mar 2026 (announcement) and Jun 11, 2026 ("closed as planned May 31") |
| Vespaio, 1610 S Congress Ave | 1998 | February 28, 2026 | Spectrum News, Jan 6, 2026; CultureMap Austin (address) |
| Little Mexico, 2304 S 1st St | 1986 in North Austin; this site since 1994 | Last day February 28, 2026; the owner retired | Austin American-Statesman, Feb 3, 2026 |
| Hideout Theatre, 617 Congress Ave | Founded 1999 | Left downtown the weekend of March 20, 2026; shows continue at its North Lamar annex | CultureMap Austin, Mar 2026; KUT, Oct 12, 2026; Austin Chronicle (founding) |

The closing dates for Vespaio and Little Mexico are the dates announced beforehand; no later report was opened to confirm the last day.

**Closing years added November 2026.** Six closed businesses carried a closing date as text but no closing year, so the map never drew them as closed. Each date was checked against a published report before the year was added:

| Business | Closed | Source | Also corrected |
|----------|--------|--------|----------------|
| Contigo, 2027 Anchor Ln | December 30, 2021 | Community Impact, Dec 20, 2021 | |
| Weather Up, 1808 E Cesar Chavez St | June 2, 2019 | CultureMap Austin, Jun 4, 2019 (relaying social media reports); Community Impact, Aug 25, 2019 ("closed in early June") | |
| Stay Gold, 1910 E Cesar Chavez St | By February 1, 2021 | Austin Chronicle, Feb 1, 2021 (owners confirm it has left the property) | Opened January 2015, not April (Community Impact, Feb 26, 2020: fifth anniversary on Jan. 21) |
| Rosewood, 1209 Rosewood Ave | December 31, 2022 | Eater Austin, Jan 5, 2023 | |
| Redbud Ice House, 2027 Anchor Ln | June 1, 2025 | Community Impact, May 29, 2025; Austin Chronicle, Jun 5, 2025 | The record said June 1, 2024, which was a year early. Opened March 2024 |
| Old Thousand, 4805 Burnet Rd | December 2023 | Community Impact, Nov 29, 2023 (closing announced for Dec. 3) | |

**Years at the present address (December 2026).** A record's `est` is the year a business was founded, which can be earlier than the year it came to the building it is in now. For the 23 operating records founded in 2001 or earlier, a published statement of the year at the present address was looked for. Nineteen have one, held in `sinceHere` with its source. Where a tracked business has been at its address 25 years or more, the map card, the story card and the presenter's watch list (§4.4) say so. The pages were opened and quoted by a research pass; the three Texas Historical Commission markers were read again afterwards and matched. The other sixteen rest on that pass's quotations.

| Business | At this address since | Source |
|----------|-----------------------|--------|
| Sam's BBQ, 2000 E 12th St | 1957; the building was rebuilt after a 1992 fire | Southern Foodways Alliance interview, 2007; Austin FC community page, 2025 |
| Victory Grill, 1104 E 11th St | 1947 | Texas Historical Commission Atlas, marker 5507015520 |
| Downs Field, 2816 E 12th St | 1954 | Texas Historical Commission Atlas, marker 5507017811 |
| Joe's Bakery, 2305 E 7th St | 1969 | Austin American-Statesman (Michael Barnes), Jan 15, 2026 |
| Cisco's, 1511 E 6th St | 1955 or earlier | KUT, Jan 29, 2019 (1955); Travis County Historical Commission, Aug 21, 2022 (1950) |
| Rosewood Park, 2300 Rosewood Ave | 1929 | City of Austin Parks and Recreation, Oct 16, 2026 |
| Mt. Olive Baptist Church, 1800 E 11th St | Present building 1986; on this site since 1956 | The church's history page; Preservation Austin historic churches tour, 2021 |
| Huston-Tillotson University, 900 Chicon St | 1881, as Tillotson College | The university's history page |
| The Broken Spoke, 3201 S Lamar Blvd | 1964 | Texas Historical Commission Atlas, marker 5000023384 |
| Saxon Pub, 1320 S Lamar Blvd | 1990 | Austin Chronicle, Jun 11, 2010; Community Impact, Jan 14, 2017 |
| Barton Springs Pool | About 1918, when the springs were deeded to the City; the present pool dates from the late 1920s | Texas Historical Commission Atlas, marker 5453006443 |
| Stubb's BBQ, 801 Red River St | 1996 | Austin Chronicle, Mar 2007 |
| Elysium, 705 Red River St | 2001 | Austin Chronicle, Sep 1, 2026 |
| Avenue B Grocery, 4403 Avenue B | 1909 | The Daily Texan, Jan 27, 2012 |
| Mi Madre's, 2201 Manor Rd | 1990 | Edible Austin, Jun 9, 2024 |
| Our Lady of Guadalupe Church, 1206 E 9th St | Present building 1954; on this site since 1926 | Tribeza, Jun 1, 2021 |
| Allens Boots, 1522 S Congress Ave | 1977 | The store's history page |
| The Continental Club, 1315 S Congress Ave | 1955; some accounts say 1957 | KUT, Jun 8, 2023 |
| Guero's Taco Bar, 1412 S Congress Ave | 1993 or 1995 | Austin American-Statesman (Michael Barnes), Jul 2, 2026; gueros.com |

Four have no year. No trace of Evan's Barbershop was found (it is already marked unverified). No page dates Breed & Co.'s move to West 29th Street; its 1970 store was on Guadalupe Street. For Greater Calvary Baptist Church and Santa Cruz Catholic Church, what was found does not match the address on file; both are listed in `TODO.md`.

### 1.3 Neighborhood Planning Areas

| Dataset | Features | Source | Fetched |
|---------|----------|--------|---------|
| COA NPA Boundaries | ~95 polygons | City of Austin Socrata API (dataset `inrm-c3ee`) | Mar 2026 |

---

## 2. Data Coverage Summary

| Data Type | Regions Covered | % of 269 | Notes |
|-----------|----------------|----------|-------|
| Demographics | 269 | 100% | All regions at 2020 (268 at 2024); 246 at 2000 and 2005, 256 at 2010/2015 |
| Property | 269 | 100% | All regions at 2020/2024; 257 at 2010/2015. Permit counts for 1,000 rows. |
| Socioeconomic | 269 | 100% | All regions at 2020/2024; 257 at 2010/2015. SNAP for 1,041 rows. |
| Displacement stage | 269 | 100% | Decided for every tract; 8 to 12 are not scored in a given year (§3.4) |
| Pressure score (presenter tools) | 269 | 100% | Computed from available sub-indices; re-weighted when data missing (see §3.8) |
| Legacy Businesses | 43 | 16% | Concentrated in East Austin, South Lamar, downtown. Reflects survey coverage, not absence of cultural assets. |
| Preservation Austin | ~30–40 | 11–15% | Grant/award recipients only |
| Eviction Filings | 244 | 91% | BASTA Austin filings 2014–2025 (2020 tract boundaries); Travis County only — 22 non-Travis tracts and 2010 rows have no data. 2015 rates in the 104 tracts whose boundary changed rest on estimated renter households (§1.1) |
| Preservation Austin | ~30–40 | 11–15% | Grant/award recipients only |

---

## 3. Displacement Stages (Map Colors)

### What a stage is, and what it is not

Every census tract and every multi-tract neighborhood on the map is placed in a **displacement stage**, or in none. A stage is a category decided by three tests on census figures. It is not a score, it is never averaged, and it is never interpolated between years.

The tests are those of Appendix 3 of *Uprooted: Residential Displacement in Austin's Gentrifying Neighborhoods, and What Can Be Done About It* (Way, Mueller and Wegmann, University of Texas at Austin, 2018), a study the City of Austin commissioned. That appendix adapts Lisa Bates, *Gentrification and Displacement Study* (Portland, 2013). The City of Austin publishes its own updates of the same test as "Displacement Risk Areas". This site works the test out itself, from Census Bureau tables, for each census year it shows (`scripts/build_stages.mjs` → `data/stages.js`; `npm run build:stages`). §12 traces each formula to the place it comes from and lists the choices that are this site's own.

A stage describes an area as a whole. It is **not** a statement about any block or household, and "no stage" does not mean no one there is at risk of displacement.

> **November 2026 change.** Until this revision the map was colored by a 0–100 composite score cut into four bands named Stable, Early pressure, Active displacement and Historic displacement. An audit found that 92% of scored tracts fell in the top two bands, that the score followed present-day poverty (correlation 0.71) far more closely than measured demographic change (0.13), and that the tracts with the largest measured loss of Black and Hispanic residents scored mid-scale. The band names claimed stages the score did not measure. The score is kept for the presenter-only tools under a plain name (§3.8); it no longer colors the map.

### 3.1 The three tests

"Region" means the five-county Austin area: Bastrop, Caldwell, Hays, Travis and Williamson counties (503 census tracts on 2020 boundaries). "Well above" means more than half a standard deviation above the regional figure (a z-score above +0.5), where the standard deviation is taken across the region's tracts, weighted by the size of each tract's population or households, around the regional figure.

**Test 1. Vulnerable residents.** Five shares. A place is vulnerable when at least 3 of the 5 are well above the region.

| Measure | Definition | Census tables (2000 / later years) |
|---------|------------|-------------------------------------|
| People of color | Residents who are not white non-Hispanic ÷ all residents | SF1 P004 / ACS B03002 |
| Households that rent | Renter-occupied ÷ occupied homes | SF1 H004 / ACS B25003 |
| Lower-income households | Households under 80% of the region's median family income ÷ all households | SF3 P052, P077 / ACS B19001, B19113 |
| Children in poverty | People under 18 below the poverty line ÷ people under 18 with a poverty status | SF3 P087 / ACS B17001 |
| Adults without a bachelor's degree | People 25 and over without a four-year degree ÷ people 25 and over | SF3 P037 / ACS B15002 |

**Test 2. Demographic change since 2000.** Four changes, each compared with the region's own change over the same years. Change is "yes" when at least 2 of the 4 are well above the regional change **and** the four average at least half a standard deviation above it.

| Measure | Change measured as |
|---------|--------------------|
| Households that own | Percentage points |
| White, non-Hispanic residents | Percentage points |
| Adults with a bachelor's degree | Percentage points |
| Median family income (SF3 P077 / ACS B19113) | Percent, in dollars of each year |

**Test 3. Housing market.** Median home value (SF3 H085 / ACS B25077) in 2000 and in the year tested, and the percent rise between them. Each is ranked among the scored tracts on this site and called **high** when it is in the top two fifths (above the 60th percentile). A tract with fewer than 50 owner-occupied homes in either year uses median gross rent instead (SF3 H063 / ACS B25064), ranked the same way.

| Pattern | Value in 2000 | Value today | Rise since 2000 | And |
|---------|---------------|-------------|-----------------|-----|
| Accelerating | any | not high | high | |
| Appreciated | not high | high | high | |
| Adjacent | not high | any | not high | touches a tract whose value today or rise is high |

For the 2020–2024 survey the lines were: people of color 60.9% (region 51.3%), renters 55.2% (41.7%), lower-income households 59.5% (50.3%), children in poverty 18.5% (11.1%), adults without a bachelor's 58.7% (49.1%); a 2000 home value of $134,660, a value today of $626,040 and a rise of 374%. The lines for every year are stored in `STAGE_REGION` in `data/stages.js`, and each story card prints the ones that applied to it.

### 3.2 The stages

| Stage on the map | The study's type | Vulnerable | Demographic change | Housing |
|------------------|------------------|------------|--------------------|---------|
| Vulnerable | Susceptible | yes | no | adjacent |
| Vulnerable | (no type in the study) | yes | any other combination | any other combination |
| Early | Early: Type 1 | yes | no | accelerating |
| Early | Early: Type 2 | yes | yes | adjacent |
| Dynamic | Dynamic | yes | yes | accelerating |
| Late | Late | yes | yes | appreciated |
| Continued loss | Continued loss | no | yes, or white share and bachelor's share both up | appreciated |
| Continued loss | Rapid loss (see below) | no, but yes in 2000 | yes | accelerating |
| No stage | | no | anything else | anything else |

The map draws five stages in one hue, light to dark (`STAGE_CLASSES` in `utils/stages.js`): Vulnerable `#eba259`, Early `#de7b2e`, Dynamic `#c9550a`, Late `#a7320c`, Continued loss `#75201a`. The ramp was checked for steadily falling lightness and for steps that stay apart under color-vision deficiency. Places with no stage are left nearly clear, so the staged places read as the pattern. The side panel and the story card name the study's exact type beside the stage where it says more ("Vulnerable · Susceptible", "Continued loss · Rapid loss").

The six typed rows are Table 1 of Bates (2013), which the UT study follows, and the City's 2022 file applies them exactly. The sources word the continued-loss condition in three ways; §12.2 gives them, and shows from the City's own results which reading is in use.

**Two rows are not in the UT table.**

- *Vulnerable, no type.* The study gives no type to a vulnerable tract whose market shows none of its patterns. This site still shows it as Vulnerable, because the first test is met.
- *Rapid loss.* The study has no row for a tract that was vulnerable in 2000, no longer is, shows demographic change, and whose home values are rising fast but are not yet high. Several East Austin tracts with the largest measured loss of residents of color fall there (tracts 21.07, 21.09 and 21.10 in the 2020–2024 survey). The City's updates call such tracts "rapid loss" and group them with continued loss as "chronic displacement risk". This site does the same, using its own 2000 reading for "was vulnerable". The City's exact rule is not published, so this row is this site's rule, not the City's.

Tracts in each stage, by census year:

| Year (survey) | Vulnerable | Early | Dynamic | Late | Continued loss | No stage | Not scored |
|---------------|-----------|-------|---------|------|----------------|----------|------------|
| 2010 (2006–2010) | 54 | 23 | 6 | 2 | 8 | 165 | 11 |
| 2015 (2011–2015) | 53 | 21 | 6 | 6 | 8 | 165 | 10 |
| 2020 (2016–2020) | 42 | 21 | 5 | 5 | 19 | 167 | 10 |
| 2024 (2020–2024) | 38 | 22 | 4 | 0 | 29 | 168 | 8 |

No tract reads as Late in the 2020–2024 survey. The two that did in the 2019–2023 survey now read as Continued loss.

**What replacing the latest survey changed (November 2026).** Moving from the 2019–2023 survey to 2020–2024 changed the stage shown for 45 of the 269 tracts (17%); no multi-tract neighborhood changed. The two surveys share four of their five years of interviews, so much of that movement is sampling noise at the tests' fixed lines, not four years of change. For scale, 49 tracts differ between the 2016–2020 and 2019–2023 readings. A stage is a reading of one survey; a tract near a line can cross it and cross back.

### 3.3 Years

| Slider year | What the map shows | Source |
|-------------|--------------------|--------|
| Before 2000 | Boundaries only | The site holds no census figures before 2000 |
| 2000–2009 | Test 1 only: vulnerable in 2000, or not | 2000 Census (SF1 and SF3) |
| 2010–2014 | Stage | American Community Survey 2006–2010 |
| 2015–2019 | Stage | American Community Survey 2011–2015 |
| 2020–2023 | Stage | American Community Survey 2016–2020 |
| 2024 on | Stage | American Community Survey 2020–2024 |

Change is always measured from 2000, so 2000 itself has no stage: 78 tracts were vulnerable, 179 were not, 12 were not scored. A slider year shows the latest census year at or before it; the time bar names the survey.

Figures from before 2020 are carried onto today's (2020) tract boundaries with the Census Bureau's tract relationship files: 2000 tracts to 2010 tracts by the share of the 2000 tract's people (for counts of people) or homes (for counts of homes), and 2010 tracts to 2020 tracts by land area, the only measure that file carries. Counts are allocated and summed before shares are taken. A median cannot be allocated, so a carried median is the average of the source tracts' medians weighted by the families, owner homes or renter homes each contributes.

### 3.4 Places that are not scored

A place is left out of the tests, and drawn in gray with a dashed edge, when in that year:

- it has fewer than 500 residents (the airport, tract 9800; and tract 16.06 in West Austin, with 228 residents in the 2020–2024 survey), or
- half or more of its residents are enrolled in college or graduate school (the University of Texas and West Campus tracts 6.01 and 6.05–6.08; the Pleasant Valley student-apartment tracts in the 2010 and 2015 surveys), or
- half or more live in group quarters such as dormitories, barracks or a jail (tract 23.19), or
- fewer than three of the five vulnerability measures can be computed.

The UT study excluded the airport, the UT campus, Camp Mabry and two West Campus tracts by hand; this site applies a rule each year instead, and does not single out Camp Mabry. The thresholds (500 residents, one half) are this site's round numbers, not figures from research (§12.4). A share is not computed on fewer than 50 people or homes.

### 3.5 Neighborhoods

A neighborhood of two or more tracts is put through the same three tests on its combined figures: counts are added across its tracts, medians are averaged by population (as elsewhere on the site, §7), and "adjacent" looks at every tract that touches the neighborhood from outside. Its stage is therefore its own reading and can differ from the stages of its tracts. A one-tract neighborhood has its tract's stage.

### 3.6 Check against the City of Austin's map

The City's *Displacement Risk Areas 2022* (data.austintexas.gov, dataset `t8nv-zcp9`, retrieved November 2026) covers the same 269 tracts. Its 2022 result and this site's reading of the 2020–2024 survey agree as follows:

| Compared | Agree | Of | Share |
|----------|-------|----|-------|
| Vulnerable, yes or no | 223 | 260 | 86% |
| Demographic change, yes or no | 225 | 248 | 91% |
| Housing market pattern | 190 | 258 | 74% |
| Stage (the study's type, with "stable" as no stage) | 174 | 235 | 74% |
| The City's three groups: vulnerable, active, chronic | 187 | 250 | 75% |

Agreement on the stage was 80% when this site's latest survey was 2019–2023. It falls as this site moves to newer surveys while the City's file stays at 2022 (no newer edition was on the City's data portal in November 2026). The two are not expected to match exactly: the City used earlier survey years, HUD data for low-income households, and it carries some tracts over from its earlier maps as "historical displacement" (15 tracts, left out of the stage comparison). The side panel and the story card print the City's category beside this site's stage so a reader can see both. The comparison is recomputed on every build (`STAGE_CHECK` in `data/stages.js`).

The stages also line up with change that can be measured directly. Mean change since 2000 among the tracts in each stage in the 2020–2024 survey (each measure averaged over the tracts that report it):

| Stage | Tracts | White non-Hispanic share | Adults with a bachelor's | Median family income |
|-------|--------|--------------------------|--------------------------|----------------------|
| Vulnerable | 38 | −16.5 points | +10.5 points | +80% |
| Early | 22 | −3.4 points | +18.2 points | +82% |
| Dynamic | 4 | +8.8 points | +36.7 points | +189% |
| Late | 0 | | | |
| Continued loss | 29 | +23.9 points | +42.4 points | +317% |
| No stage | 164 | −13.8 points | +15.9 points | +123% |

(Region: −12.0 points, +14.3 points, +114%. The second test uses these same measures, so the table shows the stages are ordered as intended; it is not an independent test of them.) Of the 78 tracts that were vulnerable in 2000, 29 are in continued loss, 3 dynamic, 18 early, 13 still vulnerable with no change measured, and 15 have no stage. Of the 179 that were not vulnerable in 2000, 25 are vulnerable now; most are outer tracts.

For single places: The tracts with the largest fall in residents of color since 2000 read, across 2000, 2010, 2015, 2020 and 2024: Holly (tract 10) vulnerable, dynamic, late, continued loss, continued loss; Holly (9.02) vulnerable, dynamic, dynamic, late, continued loss; Chestnut (8.03) vulnerable, then continued loss in every later year; Rosewood (8.02) vulnerable, dynamic, dynamic, late, continued loss.

### 3.7 Where this departs from the UT method

| Appendix 3 | This site | Why |
|------------|-----------|-----|
| Low-income households from HUD's CHAS tables (under 80% of area median family income, adjusted for household size) | Households under 80% of the region's median family income, counted from the census income brackets; the bracket the line falls in is split evenly | CHAS is not published for every survey year used here. The line is not adjusted for household size. |
| "Appreciated" described with a 1990 home value | Uses the 2000 value | The site holds no 1990 figures. The appendix's own spreadsheet formula also tests the 2000 value. |
| One reading, 2000 to 2012–2016 | A reading for 2010, 2015, 2020 and 2024, each against 2000 | The map has a year slider. |
| Tracts carried between boundaries with Brown University's Longitudinal Tract Database, to 2010 tracts | Census Bureau relationship files, to 2020 tracts (§3.3) | The site's tracts are 2020 tracts. |
| Five tracts excluded by hand | A rule, applied each year (§3.4) | Student areas moved over the period. |
| Home values in 2016 dollars | Dollars of each year | Rescaling every tract by the same factor does not change its rank. |
| Region's median family income for 2000 taken from the census | The five counties' medians, weighted by their number of families ($59,196) | The 2000 Census API has no figure for the metropolitan area. Appendix 3 suggests this fallback. |
| Vulnerable tracts with no market pattern are unclassified; no "rapid loss" | Shown as Vulnerable; rapid loss added (§3.2) | See §3.2. |
| Continued loss: white share and bachelor's share "increasing" (worded differently on the project's page and in Bates) | Demographic change, or both shares up | The reading the City's 2022 results show in use (§12.2). |

### 3.8 The pressure score (presenter tools only)

The 0–100 composite score that colored the map before November 2026 is still computed (`data/auditedDvi.js`) and still feeds the presenter-only Compare view, where it is called the pressure score (the code and some labels keep the old abbreviation, DVI). It sums up **present-day conditions**: rent burden, renter share, poverty, rent against income, home-value appreciation. It is not a stage and is not shown in the public build. Its bands are plain quarters of the scored tracts pooled over 2015, 2020 and the 2019–2023 survey under the default weights (set in November 2026 and not recomputed when the latest survey became 2020–2024): under 37, 37–46, 46–56, and 56 and over (`DVI_BINS` in `utils/math.js`), drawn in a blue-gray ramp so they are not mistaken for stages.

#### Sub-Index Composition

The weights and ceilings below were set by judgment when the score was first built. The project's history records no source for them (§12.4). The last column checks each ceiling against the 2019–2023 survey figures the site held in November 2026; it has not been recomputed for 2020–2024.

**Demographic Vulnerability (default weight: 35%)**

| Component | Weight | Formula | Ceiling | Against the 2019–2023 figures |
|-----------|--------|---------|---------|--------------------------|
| Rent Burden | 50% | `rent_burden_pct / 55 * 100` | 55% of renters | `rent_burden_pct` is the share of renters paying 50% or more of income on rent (§1.1). The 95th percentile is 50; 9 of 266 tracts are at or over the ceiling. |
| Renter Share | 30% | `(100 - pct_owner_occupied) / 75 * 100` | 75% renters | Well under the 95th percentile, which is 96. 57 of 267 tracts are at or over the ceiling, so this component does not separate the most heavily rented tracts. |
| Foreign-Born | 20% | `pct_foreign_born / 40 * 100` | 40% of residents | The 95th percentile is 35; 4 of 268 tracts are at or over. |

**Market Pressure (default weight: 35%)**

| Component | Weight | Formula | Ceiling | Against the 2019–2023 figures |
|-----------|--------|---------|---------|--------------------------|
| Home Value Appreciation | 50% | `pct_home_value_change_yoy / 15 * 100` | 15% a year | The median tract is at 14.7 and 117 of 244 tracts are at or over the ceiling, so this component no longer separates tracts. |
| Rent-to-Income Ratio | 50% | `(rent * 12 / income) / 0.50 * 100` | 50% of income on rent | The 95th percentile is 36; 4 of 256 tracts are at or over. |

**Socioeconomic Stress (default weight: 30%)**

| Component | Weight | Formula | Ceiling | Against the 2019–2023 figures |
|-----------|--------|---------|---------|--------------------------|
| Poverty Rate | 40% | `poverty_rate / 30 * 100` | 30% of residents | The 95th percentile is 31; 18 of 268 tracts are at or over. |
| Unemployment | 30% | `unemployment_rate / 15 * 100` | 15% of the labor force | The 95th percentile is 11; 4 of 268 tracts are at or over. |
| Eviction Filings | 30% | `eviction_filing_rate / 10 * 100` | 10 per 100 renters | The 95th percentile is 9.5; 11 of 242 tracts are at or over. |

#### Composite Formula

```
score = (W₁ × Demographic Vulnerability) + (W₂ × Market Pressure) + (W₃ × Socioeconomic Stress)
```

Default weights: W₁ = 0.35, W₂ = 0.35, W₃ = 0.30. The presenter can adjust these on the Plan & weights page (presenter mode). That page also counts, for the latest survey, how many tracts fall in a different band than under the default weights and the median size of the change; both are plain counts of the scores above, not new measures.

**Missing data re-weighting:** When a sub-index is unavailable (e.g., a region has demographic data but no property data), the remaining sub-indices are re-weighted to sum to 1.0. Re-weighting also applies **within** each sub-index: a missing field is excluded and the remaining fields' weights are re-normalized, rather than the field being scored as zero. Each score carries a `coverage` value (fraction of the 8 input fields present). A tract-year with fewer than 3 of the 8 fields gets no score.

**Low-confidence boost:** Each data row carries an `audit_confidence` score (see §9.1). When the average confidence across a region's available data sources falls below 0.5, the Socioeconomic Stress weight is boosted by 10 points before re-normalization.

#### Affluence Gate

A region is flagged `isExcluded` when `median_household_income > $129,000` (150% of Austin city median of $86,000) **and** `pct_owner_occupied > 75%`. Its score is capped at 20. The gate applies to the score only; on the map such tracts simply have no stage.

#### Interpolation

`interpolateDvi(regionId, year)` performs linear interpolation between score data points. When the requested year falls before the earliest or after the latest data point, the function returns the boundary value (no extrapolation beyond the data). Stages are never interpolated.

### 3.9 Region Merging

Some census tracts are administratively merged in this tool — a secondary tract ID redirects to a primary tract ID via `MERGE_LOOKUP`. When a merged region is selected, business counts and demographic data are computed across all member tracts. This explains why some regions appear to have significantly more businesses than their neighbors: they may represent 2–3 merged tracts while adjacent regions represent single tracts. 232 "visible" regions remain after merging (out of 269 total).

---

## 4. Map View

### What the map shows

- **Polygon fill color:** the place's displacement stage at the selected year (§3.2). A slider year shows the latest census year at or before it (§3.3).
- **Selecting a place** (a click on the map, a search result, or a suggestion in the "Start here" card) opens the **place panel** beside the map. The panel is the same for a census tract and for a neighborhood.
- **Story card:** "Open the story card" in the place panel opens that place's full profile as its own page, with its own address (`#/card?tract=84` or `#/card?hood=montopolis`). It can be printed; a section is not split across sheets.
- **Search:** neighborhoods, census tracts (by name or number) and tracked cultural anchors are matched in the browser. A street address is resolved by OpenStreetMap's Nominatim service, only when the person chooses "Look up … as a street address"; the address is then assigned to the census tract whose polygon contains it.
- **Time slider:** moves from 1990 to 2026 in 1-year increments. The map opens on 2026, the present, where every dated layer is complete; the stage colors there are the 2024 reading, and the time bar names the survey beside the year. Past 2024 the stages stay as they are and only the dated layers change (business closures, school closures, Preservation Austin listings).
- **Key moments:** the marks under the slider open short notes on city policy (`TIMELINE_EVENTS` in `data/constants.js`). Two were added in December 2026. City Council's vote of May 22, 2025 to pay $104 million for the supports of decks over I-35 (KUT, May 22, 2025; Austin Chronicle, May 29, 2025, for the 8–2–1 count). The Federal Transit Administration's Record of Decision on light rail, January 16, 2026 (KUT and Community Impact, both Jan 16, 2026). Marks are placed by year, so the bar holds one per year. A click or tap opens the mark whose line is nearest the pointer: on a phone the buttons of neighbouring years overlap.

### Place Panel

Built by `buildPlaceSummary()` in `utils/placeData.js`.

| Item | Source | Calculation |
|------|--------|-------------|
| Title and sub-line | `data/placeNames.js`, `data/regionIndex.js` | See §4.3. The sub-line gives the census tract number and the council district that contains the tract's center point. |
| Displacement stage | `data/stages.js` via `utils/stages.js` | The stage at the latest census year at or before the slider year, with the study's exact type, one sentence on why, and the three tests as one line each (§3.1). Between 2000 and 2009 it shows only "vulnerable in 2000" or not. A neighborhood of several tracts is tested on its combined figures (§3.5). |
| City of Austin's 2022 map | `CITY_RISK_2022` in `data/stages.js` | The City's own category for the same tract (vulnerable, active or chronic displacement risk, or none), shown beside the 2020 and 2024 readings (§3.6). For a neighborhood, the count of its tracts in each category. |
| Measured change sentence | `audited_demographics_normalized.json` | Black + Hispanic share of residents, and renter share, at the earliest reliable census year (2000, else 2010) and the latest (2024, else 2020). For a neighborhood, population-weighted shares using only years in which every one of its tracts was measured. Renter share is derived as 100 minus owner-occupied share. |
| Median household income, median home value | `audited_socioeconomic_normalized.json`, `audited_property_normalized.json` | Value at the closest available year (§4.1), in nominal dollars, with that year shown. For a neighborhood, a population-weighted average of tract medians (§7). |
| Cultural anchors tracked | `data/businesses.js` | Count of operating and closed anchors whose `region_id` is the tract (or any tract of the neighborhood). |
| Preservation Austin records nearby | `data/preservationAustin.js` | Count of grants, awards and advocacy items within 0.012° of the tract's center (§4.2). |
| Demolition permits, and the count per 1,000 homes | `data/permits.json`; homes from the census property file | Demolition permits the City issued in the five full calendar years before the permit file's last year (2021 to 2025), then that count for every 1,000 homes, with the middle census tract's figure beside it (§4.4). The line credits the City. |
| Home remodel and addition permits, and the count per 1,000 homes | `data/permits.json`; homes from the census property file | The same five years and the same reading as the demolition line (§4.4). |
| Turning point | `data/tippingPoints.js` | Named when the tract belongs to a documented corridor. |

### Story Card

Built by `buildStoryCard()` in `utils/placeData.js`. It always describes the latest census year (2024), whatever the slider shows.

| Section | Source | Calculation |
|---------|--------|-------------|
| What the data shows | `data/stages.js`, demographics | The stage in the 2020–2024 survey and one sentence on why; the measured-change sentence from the place panel; the City's 2022 category; the stage at each census year as a labeled strip. |
| How the stage was decided | `data/stages.js` | The three tests with their numbers: each measure here, the regional figure, and the line it had to pass (§3.1). Shown only for a scored place. |
| Who lives here | `audited_demographics_normalized.json` | Stacked shares of White non-Hispanic, Black, Hispanic or Latino, Asian and other residents for the census years that have data. `other = 100 − the four groups`. |
| The economics | Demographics, property and socioeconomic files | Eight measures (income, home value, rent, rent burden, poverty, unemployment, eviction filings, SNAP). Each shows its latest value and the change since its earliest measured year, with a small trend line over its own years. Dollars are nominal, not inflation-adjusted. For a neighborhood, values are population-weighted across tracts and a year is used only when every tract that carries the measure has a value that year. |
| The turning point | `data/tippingPoints.js` + census data | A hand-written narrative per corridor; the home-value figures are computed from the audited data by `computeTippingStats()`. |
| Cultural anchors still here / What has been lost | `data/businesses.js` | Operating anchors with the year they opened; closed anchors with the year they closed, where recorded. |
| Preservation Austin grants, awards and advocacy nearby | `data/preservationAustin.js` | Items within 0.012° of the tract's center (§4.2), newest first. |

The earlier three-tab detail panel (Demographics / Economics / Culture, `components/RegionDetailPanel.jsx`) is no longer shown; the story card carries its content.

### 4.1 Closest Year Matching

When the time slider is set to a year that doesn't have an exact data match for a region, the system uses `closestRow(rows, year)` to find the nearest available data point. For example, if the slider is at 2015 but a region only has data for 2014 and 2016, the 2014 row is returned. This means the Economics tab may display data from a year 1–2 years offset from the slider position. The displayed year in the panel reflects the actual data year, not the slider year.

### 4.2 Preservation Austin Proximity Matching

PA items (grants, awards, etc.) are matched to regions using geographic proximity: any PA item within 0.012 degrees (~1.3 km) of a region's centroid is associated with that region. This radius approximates the average extent of a census tract in urban Austin. The threshold is deliberately generous to account for the fact that PA grants often benefit an area broader than a single building address.

### 4.3 Place Names

A place is titled the same way in the panel, the story card, the hover label and the search list (`utils/places.js`). Internal ids are never shown.

A census tract carries a neighborhood name only where a City of Austin Neighborhood Planning Area (NPA) polygon supports it. `scripts/build_place_names.mjs` reads the share of each tract's area that falls inside each planning area (`data/audit_output/tract_npa_overlap.json`) and applies this rule, in order:

| Basis | Rule | Example title | Tracts |
|-------|------|---------------|--------|
| Named | One planning area covers 80% or more of the tract | "Montopolis" | 81 |
| Split | Two planning areas each cover 25% or more | "Govalle / Holly area" | 26 |
| Majority | One planning area covers 50% or more | "Old West Austin area" | 6 |
| Census | None of the above (mostly suburban tracts outside planning-area coverage) | "Census tract 419" | 119 |

The census tract number is always available as the second line, and the panel states the basis in a sentence (for example, "This tract straddles two City planning areas: Chestnut (51%) and Central East Austin (49%)"). Earlier heuristic names for tracts outside planning-area coverage are not used.

#### Naming audit (November 2026)

| Check | Result |
|-------|--------|
| Tract / planning-area overlap recomputed from the shapes | All 232 tracts reproduce the stored overlap within 1 point, and all 232 titles reproduce exactly. No tract carries a name its area does not support. |
| Neighborhoods (tract unions) against the City planning area of the same name | Of 44 named neighborhoods, 13 cover 90% or more of the City's area, 16 cover 70–89%, 7 cover 50–69% and 8 cover less than half (Govalle 32%, Georgian Acres 38%, Upper Boggy Creek 40%, MLK-183 42%). |
| City planning areas with no neighborhood on the site | 21 of 65, because no tract sits 80% inside them: Chestnut, East Cesar Chavez, Hancock, Heritage Hills, Highland, Holly, Hyde Park, Johnston Terrace, MLK, North Loop, North University, Old Enfield, Old West Austin, Pecan Springs-Springdale, Rosedale, Southeast, Sweetbriar, Triangle State, UT, West Congress, Windsor Road. |
| Tract shape against the Census Bureau's land + water area for that tract number | 174 of 269 shapes match within 2%. The other 95 are smaller, never larger: tracts on the edge of the mapped area are clipped. Of the 232 shown as their own place, 27 show less than a quarter of the real tract and 13 show a quarter to a half, while the figures describe the whole tract. |

What this means: a neighborhood on this site is the set of census tracts that best fits a City planning area, not the planning area itself, and census tracts cut across several of the neighborhoods this site is most about. The area-name layer below shows the City's real boundaries beside the tract-based figures.

#### Area names on the map

The names drawn on the map, and the outline shown when one is chosen, come from the City of Austin Neighborhood Planning Areas file and nothing else (`scripts/build_area_names.mjs` → `data/shapes/areas.min.json`, `data/areaNames.js`):

| Zoom | Names shown | Count |
|------|-------------|-------|
| Zoomed out (11 and below) | Combined planning areas ("East MLK": MLK, MLK-183, Pecan Springs-Springdale) and planning areas that belong to no combined area | 18 + 21 |
| Default (12–13) | Planning areas ("Holly", "Chestnut", "Rosewood") | 65 |
| Zoomed in (14 and above) | Planning areas plus named sub-districts ("Blackland", "Rogers-Washington-Holy Cross") | 65 + 20 |

Sub-districts that name a road or a zoning device rather than a place (a lane, an avenue, an infill exclusion zone) are left out. Two City names that are initials are spelled out on the label: RMMA (the former Robert Mueller Municipal Airport) reads "Mueller (RMMA)" and UT reads "University of Texas". A name is skipped where it would overlap another, so not every name shows at every zoom; all of them are in the search box.

Choosing a name outlines the City boundary and opens a card listing the census tracts that overlap it, with two shares for each: how much of the area the tract makes up, and how much of the tract lies inside. The card does not show figures for the area itself, because every figure on the site is counted by tract. No "East Austin" or "South Austin" level exists in the layer: the City publishes no boundary for those, and this site does not draw its own.

### Map Overlays

| Overlay | Data Source | Display |
|---------|-----------|---------|
| Business pins (green/gray) | `LEGACY_OPERATING`, `LEGACY_CLOSED` | Circle markers filtered by year. Green = operating, gray = closed. |
| Preservation Austin dots | `PA_ALL` | Color-coded by type: grant = purple (#7c3aed), merit award = blue (#2563eb), legacy business = amber (#d97706), advocacy = green (#059669). Filtered by type sub-toggles and year slider. Listings that share a point are one dot whose card lists them all (20 points hold 56 listings: a repeat address, or the center of a neighborhood). The 20 listings with no place of their own (citywide and statewide work, publications, awards to people) are filed at one downtown point and drawn there as a single ring, not a dot; its card says they belong to no one place. Before December 2026 each listing had its own dot, and only the top one on a point could be opened. |
| Planned light rail | `PROJECT_CONNECT_LINES`, `LIGHT_RAIL_STATIONS` in `data/projectConnect.js` | The Phase 1 route (dashed, because it is not built) and its 15 stations, from Austin Transit Partnership's published layers (§1.2). The layer's unfunded extensions are not drawn. |
| City permits circles | `data/permits.json` (loaded when the layer is switched on) | One see-through circle per census tract at its center point; its area stands for a count (§4.4). New homes are cyan (#0891b2), demolitions magenta (#a21caf), home remodels olive (#4d7c0f). The three were checked for color-vision separation and contrast. Hovering gives the number; selecting a circle gives every count for the tract. |

### 4.4 City Permits Layer

The "City permits: new homes, demolitions" layer shows, per census tract, building permits the City of Austin has issued. It is a record of approvals. It is not part of the stages or of the pressure score.

**Source and credit.** City of Austin, *Issued Construction Permits* (data.austintexas.gov, dataset `3syk-w9eu`; public domain), fetched December 13, 2026; the latest issue date in it is December 12, 2026. The legend and every card on the map name the source. `npm run build:permits` (`scripts/build_permits.mjs`) rebuilds `data/permits.json`; add `-- --refresh` to fetch the City's file again.

**No personal details.** The City's file carries contractors' and applicants' names, phone numbers and addresses. The build script never asks for those columns, and `data/permits.json` holds counts per tract only: no name, phone number, address or point. The script stops if anything but a number would be written under a tract.

**What is counted.** These rules are this site's own (§12.4).

| Figure | Rule |
|--------|------|
| Permits used | Building permits whose work class is "New" or "Demolition" (215,895 rows), and residential building permits for a remodel or an addition (75,685 rows) |
| Left out | A permit that never authorized work: status void, withdrawn, cancelled, aborted or pending (18,068) |
| New homes | The City's housing-units figure, summed over new-construction permits. Apartment buildings are filed as commercial permits, so no permit class is left out |
| Demolitions | A count of demolition permits. The work class includes partial demolitions; fewer than 1 in 100 descriptions say "partial" |
| Home remodels | Residential building permits whose work class is "Remodel", "Addition" or "Addition and Remodel": 75,685 since 1990. Commercial remodels (104,471) are left out: most are a tenant fitting out an office or a shop |
| Still open | Status "Active" on the day the file was fetched: approved, and not yet closed out or expired. It does not change with the slider |
| Issued in a year | The calendar year the City issued the permit. The card also says how many of a year's demolition permits were closed out as done (status "Final") |
| Tract | The tract whose shape (as the map draws it) contains the permit's point. 4,690 permits fall outside the mapped tracts. 13 of the 269 tracts have no permit and no circle: they lie outside the area the City permits |

**Missing points.** On the day of the fetch the City's file listed 33,846 of these permits with no latitude or longitude: about one in seven new-construction and demolition permits, and one in fourteen home remodels. Two fills were used, in this order. (1) An earlier full download of the same file (March 23, 2026) has the City's own point for 29,566 of them (`scripts/permit_points_from_download.py`). (2) The Census Bureau's geocoder matched the street address of 1,106 more; the addresses were sent to it and written nowhere. 3,174 permits still have no point and are not on the map: 966 of them are open new-construction permits, 2 are open demolition permits and 2 are open home remodel permits. Every year through 2025 is fully placed. For 2026, 99% of demolition permits and all home remodel permits are placed, and 69% of new-construction permits, because many new homes are on streets newer than the geocoder's files. The legend says so whenever the year shown is missing more than 5%.

**Reading it.** A permit is approval to build or to demolish. It is not proof that the work happened: 4,310 of the 19,934 demolition permits in the file expired without being closed out. A circle sits at the tract's center, not where the buildings are. Circle area grows with the count; homes and demolitions have separate scales, shown in the legend. Three permits list more than 1,500 homes each (2011, 2019, 2021); they are shown as the City recorded them. Counts in the 1990s are lower than later years partly because the City's electronic record is thinner there; the file was not checked against another count.

**Demolition permits in the place panel.** The panel gives the number of demolition permits issued in the five full calendar years before the file's last year, which is still filling in: 2021 to 2025 in the December 2026 file. Beside it is that number for every 1,000 homes, where homes are the tract's housing units in the 2020–2024 survey. For a neighborhood, permits and homes are added over its tracts. A place with fewer than 100 homes gets the count and no rate. "The middle census tract" is the median of the single-tract rates, 2.2 per 1,000 homes; it is there so one number can be read against the rest, and no list ranks places by it. The figure is not part of the stages or of the pressure score. The window, the denominator and the 100-home floor are this site's own choices (§12.4).

**Watch list (presenter mode only).** `npm run build:watch` (`scripts/build_permit_watch.mjs`) lists open demolition permits whose point lies within 100 m of an operating tracked business or of a Preservation Austin listing, counting only places whose address starts with a house number. On December 13, 2026 that was 7 of 461 open demolition permits; none shared a street address with a tracked place. The list is shown under "Where to look", closed until opened. It is written to the git-ignored `private/` folder and public builds get an empty stand-in; `npm run check:public` fails if a permit number from it reaches the public build. Each row gives the work site's street address, the issue date, a link to the City's own record and the tracked places nearby with the distance to each. It names no contractor or applicant. Near is not the same as at: the view says so, and the City's record is the place to check.

**How old the buildings are.** For demolition permits that are still open or were issued in 2026, the parcel is looked up in the Travis Central Appraisal District's 2026 certified appraisal export by the property ID the City's permit carries, and the earliest year built among the buildings on that parcel is taken (`scripts/build_permit_ages.py`). A building counts as old at 50 years or more. Of the 737 demolition permits issued in 2026 that are on the map, 700 have a known year and 562 of those are on a parcel whose oldest building is 50 years old or more; of the 459 still open, 413 and 329. The layer's card gives a tract's own counts, and the presenter's watch list gives the year for each permit; the card credits the appraisal district. Limits: the export lists buildings standing on January 1, 2026, so earlier years cannot be dated from it; the oldest building on a parcel is not always the one the permit is for; Travis County only. The export also holds owners' names and mailing addresses. The script cuts the property ID, the geographic ID and the year built out of each line by position and reads nothing else.

**Home remodels.** The layer's third count, and a second line in the place panel, is home remodel and addition permits. It is offered as a sign of money going into existing homes. It is a count of approvals and nothing more: it is not in the stages or the pressure score, and a high figure in a vulnerable tract is a reason to look, not a finding. Renovation permits are watched in some neighborhood early-warning systems; that use was not checked against a source for this note, and a 2016 review of such systems (Chapple and Zuk, *Cityscape* 18(3), read in summary only) found them widely used and little tested. Points missing from the City's file were filled as for the other permits, and every recent year is fully placed.

### Anchor Density Badge

Shown in the Compare table. (It was also the badge in the header of the earlier three-tab detail panel, which is no longer shown.)

```
Anchor Density = surviving_businesses / (surviving + closed_businesses)
```

| Badge | Density | Color | Meaning |
|-------|---------|-------|---------|
| Strong anchor base | > 70% | Green | Most tracked cultural anchors still operating |
| Eroding anchor base | 40–70% | Amber | Significant losses but core remains |
| Critical anchor loss | < 40% | Red | Majority of tracked anchors have closed |
| No Data | — | Gray | Region has no tracked businesses (reflects survey coverage, not absence of culture) |

---

## 5. Compare View

### What it shows

Side-by-side comparison of two regions (or two neighborhoods in Neighborhoods mode) across four chart types.

### Charts & Data Sources

| Chart | X-Axis | Y-Axis | Data Source | Calculation |
|-------|--------|--------|-------------|-------------|
| Pressure score | Year (1990–2024) | Score, 0–100 | `AUDITED_DVI_LOOKUP` | `interpolateDvi(regionId, year)` at 8 snap years (1990, 1995, 2000, 2005, 2010, 2015, 2020, 2024). The score describes present-day conditions (§3.8); it is not the stage. |
| Median Home Values | Year (2000–2024) | $ | `SOCIOECONOMIC` array | `homeValue` field (joined from property data). Nominal dollars. |
| Median Household Income | Year (2000–2024) | $ | `SOCIOECONOMIC` array | `incomeAdj` field. Nominal dollars. |
| Demographic Composition | Year (1990–2024) | % | `DEMOGRAPHICS` array | `pctBlack`, `pctHispanic`, `pctWhite`, `pctAsian`, `pctOther` as 0–1 fractions. "All Groups" toggle shows all five; default "Focused" view shows Black and Hispanic only. |

### Comparison Narrative (auto-generated)

The narrative text below the charts is computed from:
1. **Stage and score:** Names each tract's displacement stage in the 2020–2024 survey (§3.2), then gives both pressure scores for the same survey (§3.8). Before December 2026 the sentence, and the table's score row, gave the 2020 score beside 2024 figures.
2. **Home value gap:** If `|homeA - homeB| > $100,000`, notes which has higher values.
3. **Business closures:** Counts `LEGACY_CLOSED` per region, identifies dominant cultural affiliation of losses (e.g., "predominantly African American" or "Mexican American").

The narrative uses these thresholds to avoid generating trivial comparisons — small differences are not narrated.

### Dropdown Options

- **Census Tracts mode:** Shows `REGION_NAMES` (232 visible regions after merging)
- **Neighborhoods mode:** Shows `NEIGHBORHOOD_NAMES` (~87 neighborhoods from COA NPA boundaries)

---

## 6. Triage View: Three Lenses on the Stages

*Presenter mode only (`components/TriageView.jsx`, `utils/lenses.js`).*

The Triage view asks three questions of the displacement stages of §3. Each lens sorts every one of the 269 census tracts into a group by a stated rule and shows the measured figures behind the rule. There is no composite score, no weighting and no ranking: within a group, the table is simply ordered by one measured figure, and any column can be sorted. A lens is a screening aid for committee discussion, not a finding about any neighborhood.

> **November 2026 change.** Until this revision the three lenses were weighted 0–100 scores built on the pressure score of §3.8, with categories such as "Urgent — Active Window" and "Crisis — Fund Now". They were replaced for three reasons. The score they rested on follows present-day poverty, not measured change (§3). Their weights, ceilings and "intervention window" multipliers were never checked against outcomes. And the weight sliders shown in the view did not change its results. The lenses now use the stages and census figures only.

Colors in this view are the stage colors of the map (§3.2). The lens's group is shown in words.

### 6.1 Figures the lenses add

The lenses use the stage and its three tests (§3.1) for the 2020–2024 survey, plus the figures below. They are computed by `scripts/build_stages.mjs` and written to `data/stageLenses.js`, which only the presenter build loads.

| Figure | Formula | Data |
|--------|---------|------|
| Change since 2000 (index) | Mean of the four z-scores of test 2 (§3.1): owner share, white non-Hispanic share, bachelor's share, median family income | 2000 Census and ACS 2020–2024, as in §3.1 |
| Shift since 2011–2015 (index) | The same mean, with change measured between the 2011–2015 and 2020–2024 surveys, compared with the region's change over that period and the spread of tracts around it | ACS 2011–2015 and 2020–2024: B25003, B03002, B15002, B19113 |
| Shifted, yes or no | Yes when at least 2 of the 4 z-scores are above 0.5 and the index is 0.5 or more (the rule of test 2) | |
| Value rise since 2011–2015 | (value now − value then) ÷ value then × 100. "Fast" is above the 60th percentile of scored tracts: +155% for home values, +67% for rents | ACS B25077; B25064 where fewer than 50 homes are owned |
| Rank of the rise since 2000 | (number of scored tracts with a smaller rise) ÷ (scored tracts − 1) × 100. Above 60 is the "high" of test 3 | 2000 SF3 H085 / ACS B25077 (H063 / B25064 for rent) |
| Preservation Austin listings nearby | Count of listings less than 0.012 degrees (about 1.3 km) from the tract's center point | `data/preservationAustin.js`: 183 published listings, of which 19 are filed as citywide, one as statewide and one has no published location; those 21 are not counted |
| Black + Hispanic share since 2000 | Share in 2024 − share in 2000, in percentage points (2010 where a tract has no 2000 figure) | `data/phase1_output/audited_demographics_normalized.json` (§1.1) |
| Tracked businesses | Count of legacy businesses in the tract, open and closed | `data/businesses.js` (§1.2) |

The two surveys compared for the recent shift, 2011–2015 and 2020–2024, share no interviews. The earlier one is chosen by rule: the newest survey on the site that shares no interview year with the latest. The 2016–2020 survey shares 2020 with the latest one, so it is not used for that comparison; the Census Bureau's guidance is to compare 5-year surveys that do not overlap (§12.3). Applying the rule of test 2 to this pair of surveys is this site's own extension of the published method (§12.4). For the period, the region's change and the line a tract must pass were: owner share +0.3 points (line +6.8), white non-Hispanic share −4.9 (line +1.0), bachelor's share +9.3 (line +14.7), median family income +60.2% (line +84.3%).

### 6.2 Trajectory lens

**Question:** *Where is change moving now?*

| Group | Rule | Tracts |
|-------|------|--------|
| Starting to shift | Stage is Vulnerable, and the population shifted between the two surveys | 6 |
| Shifting now | Stage is Early, Dynamic or Late, and the population shifted between the two surveys | 14 |
| Reached continued loss since 2015 | Stage is Continued loss now and was something else in the 2011–2015 survey | 25 |
| In a stage, no recent shift | Stage is Early, Dynamic or Late, and no shift was measured between the two surveys | 12 |
| Vulnerable, no shift measured | Stage is Vulnerable, and no shift was measured | 32 |
| Continued loss by 2015 | Stage was already Continued loss in the 2011–2015 survey | 4 |
| No stage | No stage in the 2020–2024 survey | 168 |
| Not scored | §3.4 | 8 |

Of the 20 tracts in the first two groups, 15 show no change on the longer test since 2000: the shift is recent. The table also shows each tract's stage in the 2010, 2015, 2020 and 2024 readings.

**Chart:** x = change since 2000 (index), y = shift since 2011–2015 (index), with both lines at 0.5.

### 6.3 Equity lens

**Question:** *Where do vulnerable residents live, and where has Preservation Austin's recorded work been?*

| Group | Rule | Tracts |
|-------|------|--------|
| Vulnerable residents, no listing nearby | Stage is Vulnerable, Early, Dynamic or Late, and no listing lies within about 1.3 km of the tract's center | 58 |
| Vulnerable residents, listing nearby | The same stages, with at least one listing within about 1.3 km | 6 |
| Continued loss, no listing nearby | Stage is Continued loss, no listing within about 1.3 km | 13 |
| Continued loss, listing nearby | Stage is Continued loss, at least one listing within about 1.3 km | 16 |
| No stage | No stage in the 2020–2024 survey (39 of these have a listing nearby) | 168 |
| Not scored | §3.4 | 8 |

**Chart:** x = people of color as a share of residents in 2000, y = the same share in the 2020–2024 survey, with the diagonal marking no change. A filled dot has a listing nearby; a ring has none.

The earlier version of this lens scored a tract higher for lying east of I-35 and for having a heritage-tagged business. Both are gone. People of color as a share of residents, in 2000 and now, is measured for every tract and does the same job.

### 6.4 Matrix lens

**Question:** *Who lives here, and what is the housing market doing?*

The two forces the stages are built on, as a grid. "Vulnerable" is test 1 (at least 3 of 5 measures past the line). "Rising fast" is the rise in value since 2000 in the top two fifths, the "high" of test 3.

| Group | Rule | Tracts |
|-------|------|--------|
| Vulnerable residents, values rising fast | Vulnerable now; rise in the top two fifths | 24 |
| Vulnerable residents, values not rising fast | Vulnerable now; rise not in the top two fifths | 40 |
| Vulnerable in 2000, not now, values rising fast | Not vulnerable now, vulnerable in 2000; rise in the top two fifths | 40 |
| Not vulnerable, values rising fast | Not vulnerable now or in 2000; rise in the top two fifths | 37 |
| Not vulnerable, values not rising fast | Not vulnerable; rise not in the top two fifths, or not measured | 120 |
| Not scored | §3.4 | 8 |

**Chart:** x = rank of the rise in value since 2000 (0–100, line at 60), y = number of vulnerability measures past the line (0–5, line between 2 and 3). Dots are offset slightly up or down so they do not cover each other.

The first three groups each carry a question for the committee, shown when the group or a place in it is selected. These are prompts written for this tool. They are not Preservation Austin programs and they are not recommendations of the UT study.

### 6.5 Limits of the lenses

- **The recent shift compares two samples.** A single tract's shift can be survey noise. The groups are lists to look into, not forecasts.
- **Boundaries.** 143 of the 269 tracts had different boundaries in 2010. Their 2011–2015 figures are estimates carried from the earlier tracts (§3.3) and are marked ≈ in the table. A shift was found in 26% of those tracts and in 29% of the tracts with unchanged boundaries, so carrying does not appear to create shifts, but any one carried tract can be wrong.
- **Listings are the published record.** They are not everything Preservation Austin has done. 21 of 183 are not counted toward any tract (19 are citywide, one is statewide and one has no published location); 43 more are placed at the center of a neighborhood or area, not at a street address. "Nearby" is measured from the tract's center, so a listing inside a large tract can fall outside the 1.3 km. The 1.3 km is not from research; §12.4 shows how the counts move with it.
- **Tracked businesses** reflect where inventories were done (§1.2). No group rule uses them.
- **Tracts only.** The lenses are not offered for neighborhoods.
- **A group is not a stage.** Where a group's rule and the stage differ (31 tracts were vulnerable in 2000, are not now and have fast-rising values; 26 are in continued loss), the difference is the extra conditions of §3.2.

---

## 7. Neighborhood Aggregation

When viewing in Neighborhoods mode, the map shows 44 named neighborhoods (81 census tracts) and 151 single-tract units.

### Assignment Method

A census tract joins a named neighborhood **only when that City of Austin Neighborhood Planning Area covers at least 80% of the tract's area** (the same threshold as the "named" basis in §4.3). Every other tract, including all suburban tracts that have no planning-area polygon, stays a standalone unit and is titled as described in §4.3. Multi-tract neighborhoods must be contiguous: a tract that qualifies by area but does not touch the rest of the group reverts to a standalone unit.

- No double-counting: every tract's population and data contribute to at most one neighborhood.
- A neighborhood here is therefore the part of a planning area that census tracts can describe cleanly. A planning area whose tracts all straddle its edges has no neighborhood entry; its tracts appear individually, titled "… area".

### Aggregation Rules

| Metric | Method | Rationale |
|--------|--------|-----------|
| Population | Sum of constituent tract populations | Absolute count — additive. |
| Displacement stage | The three tests run on the neighborhood's combined figures (§3.5) | A stage is a category and cannot be averaged. |
| Demographic percentages | Population-weighted average | A tract of 500 people and a tract of 5,000 shouldn't weight equally. |
| Demographic composition chart | Population-weighted average per year (1990, 2000, 2010, 2020, 2024) | Combined populations produce a single stacked area chart for the neighborhood. |
| Median home value | Population-weighted average | Approximation. True median would require household-level data (see §10). |
| Median rent | Population-weighted average | Same approximation. |
| Median income | Population-weighted average | Same approximation. |
| Poverty rate | Population-weighted average | Rates are weighted so larger communities drive the aggregate. |
| Rent burden | Population-weighted average | Same as poverty rate. |
| Narrative callouts | Computed from aggregated neighborhood populations | Thresholds (25% population loss, 100% home value surge) applied to combined totals, not per-tract (see below). |
| Anchor density | Combined: total surviving ÷ (surviving + closed) across all tracts | Treats the neighborhood's business inventory as a single pool rather than averaging per-tract densities. |
| Businesses | Union of all businesses in constituent tracts | No weighting needed — businesses are counted, not averaged. |
| PA items | Union of all PA items near any constituent tract centroid | Uses the same 0.012-degree proximity threshold as tract-level matching. |
| Tipping point narratives | All narratives from constituent tracts, shown individually | Not aggregated — each tract's narrative displayed with its origin identified (see below). |

### Temporal Alignment for Economics Data

When aggregating property or socioeconomic data across tracts, different tracts may have different "closest available years" to the slider position. For example, if the slider is at 2015, three tracts in a neighborhood might have 2015 data while a fourth only has 2014 data.

The aggregation resolves this by using the **most common closest year** across constituent tracts as the aggregate year. In the example above, the aggregate would report year 2015 (the majority). All tracts are then weighted using their closest available data, even if one tract's data is from a slightly different year. This keeps the change arrows and inflation adjustments coherent — they compare two specific aggregate years rather than a blend.

The tradeoff: a tract whose closest year is 1–2 years offset from the majority is still included in the weighted average, which introduces a small temporal imprecision. This is preferable to excluding the tract entirely, which would change the population weights and potentially misrepresent the neighborhood.

### Narrative Callouts in Neighborhood Mode

*(These callouts belonged to the earlier three-tab detail panel, which is no longer shown. The rules are kept here because `utils/aggregation.js` still computes them.)*

The Demographics tab generates narrative callouts when significant changes are detected (e.g., "Lost 34% of its Black population between 2000 and 2010"). In neighborhood mode, these thresholds are applied to the **aggregated neighborhood-level populations**, not to individual tracts.

This means:
- A neighborhood can trigger the 25% Black population loss callout even if no single constituent tract individually crosses 25% — because the combined population loss across all tracts exceeds the threshold.
- Conversely, a single tract's sharp decline might be diluted below the threshold when combined with stable tracts in the same neighborhood.

This is intentional: neighborhood-mode callouts describe what happened to the neighborhood as a whole, not to individual tracts within it. For tract-level precision on population changes, users should switch to Census Tracts view.

The home value surge callout (>100% increase) works similarly — it compares aggregated population-weighted median home values across tracts at each time period, not individual tract values.

### Tipping Point Narratives in Neighborhood Mode

Tipping point records (`data/tippingPoints.js`) carry a hand-written qualitative narrative (`context`, policy events, citations) per corridor, joined to tracts by explicit `region_ids`. The quantitative claims — group population changes and home-value change over the corridor's decade — are **computed at render time** from the audited census data by `computeTippingStats` (`utils/math.js`), clamped to available census years (a corridor whose data starts later than its narrative decade, like Holly at 2010, is measured from its first data year), with percentage changes suppressed for group bases under 100 people. Home values use audited property medians (2010+) with the interim socioeconomic series as the pre-2010 fallback, averaged across tract medians. In neighborhood mode, the panel shows the tipping points of any corridor intersecting the neighborhood's tracts (Sept 2026 revision: previously narratives were matched by display name, which no longer matched any tract and left the card unreachable).

### Source

Neighborhood boundaries: City of Austin Neighborhood Planning Areas, dataset `inrm-c3ee` on data.austintexas.gov (Socrata SODA 2.1 API), about 95 planning areas covering central Austin.

**Build scripts:** `node scripts/assign_names_by_area.cjs` computes the tract and planning-area overlaps; `node scripts/build_neighborhoods.cjs` generates `data/neighborhoods.js` and `data/neighborhoods_geojson.js`; `npm run build:places` generates the tract titles (§4.3); `npm run build:shapes` generates the slim polygon files the site loads (`data/shapes/`).

**Note displayed in the UI (Neighborhoods view):** "Showing neighborhoods. A neighborhood combines the census tracts that sit inside a City of Austin planning area; areas without one are shown as single tracts."

---

## 8. Inflation Adjustment

### Function

`adjustForInflation(nominal_value, year, baseYear=2023)` converts dollar amounts from any year to 2023 constant dollars.

### Index

CPI-U (All Items, All Urban Consumers):
- **Primary:** a table labelled Austin-Round Rock-Georgetown MSA (BLS Series CUURA320SA0), 1998–2023
- **Fallback:** U.S. City Average (BLS Series CUUR0000SA0), used for 1990–1997

> **The primary table is unverified (checked November 2026).** The Bureau of Labor Statistics' public data service reports that series CUURA320SA0 does not exist, and BLS publishes no consumer price index for the Austin area. The table's values match none of the series checked: Dallas–Fort Worth, Houston, the South region, or the U.S. city average. The fallback table does match the U.S. city average. The function is not used by any view; it should not be used until the primary table is replaced with a verified series.

### Formula

```
adjusted_value = nominal_value × (CPI_2023 / CPI_year)
```

**Example:** $500 monthly rent in 2000 → $500 × (298.5 / 166.4) = **$897 in 2023 dollars**

### How it's used

All JSON source files store **nominal dollars** (the actual dollar amount recorded in that year).

**Not applied at present.** The place panel and the story card show dollars of each year, and their "up N% since" figures compare nominal dollars. The stage tests rank home values within one year, so inflation does not affect them (§3.7). The function remains in `utils/cpi.js` for a future view that compares dollar amounts across years.

---

## 9. Data Normalization Pipeline

### 9.1 Audit Confidence Levels

Every data row carries an `audit_confidence` score indicating how reliable the underlying data is:

| Confidence | Score | Meaning | Indicators in UI |
|------------|-------|---------|-----------------|
| High | 0.8–1.0 | Data directly from Census/ACS at matching geography and year. No interpolation or crosswalk. | Presented without indicators. |
| Medium | 0.5–0.7 | Aggregated from tract-level data with some boundary approximation, interpolated between Census years, or derived from reliable secondary sources (TCAD, BLS). | Marked with ⓘ where displayed. |
| Low | 0.2–0.4 | Estimated from sparse data, projected beyond observed years, or from less reliable sources. | Marked with ⓘ and noted as estimate. |
| None | 0.0 | No data available for this region/year/field. Sub-index excluded from the pressure score and re-weighted (see §3.8). | Shown as "—" in the UI. |

The low-confidence boost in §3.8 activates when the average confidence across a region's data sources falls below 0.5. This prevents data-sparse regions from being systematically underscored.

### 9.2 Field Name Normalization

Raw audit JSONs use inconsistent field names across regions (generated by different auditors and API sources). The normalization layer (`data/auditedData.js`) resolves this at import time:

- **20+ variant names for Hispanic %** (e.g., `hispanic_pct`, `pct_latino`, `hispanic_or_latino_percentage`, `ethnic_distribution.hispanic`) collapsed to `pct_hispanic`
- **14+ variant names for Black %** collapsed to `pct_black_non_hispanic`
- **Nested race objects** (`racial_composition`, `ethnic_distribution`) flattened to top-level fields
- **0–1 fractions** auto-detected (values ≤ 1.0 for fields expected as percentages) and scaled to 0–100
- **Property field aliases** (10+ variants each for home value, rent, housing units) mapped to canonical names

### 9.3 Indexed Maps for O(1) Lookups

After normalization, data is stored in pre-indexed Maps for constant-time access:

| Map | Key | Value | Use |
|-----|-----|-------|-----|
| `DEMO_BY_RY` | `"regionId_year"` | Single demographic row | Direct lookup by region + year |
| `PROP_BY_RY` | `"regionId_year"` | Single property row | Direct lookup by region + year |
| `SOCIO_BY_RY` | `"regionId_year"` | Single socioeconomic row | Direct lookup by region + year |
| `AUDITED_DEMO_BY_ID` | `regionId` | Array of all years | Time-series analysis |
| `AUDITED_PROP_BY_ID` | `regionId` | Array of all years | Time-series analysis |
| `AUDITED_SOCIO_BY_ID` | `regionId` | Array of all years | Time-series analysis |

`closestRow(rows, year)` finds the nearest available year when an exact match doesn't exist: it returns the row whose year is closest to the target, preferring earlier years when equidistant. `priorRow(rows, year)` returns the most recent row *before* the target year, used for computing change arrows.

---

## 10. Known Limitations

### Coverage Gaps

- **60 regions** (22%) lack property and socioeconomic data — mostly rural, industrial, or ETJ tracts with sparse or no residential housing stock. DVI for these regions is computed from demographics only (Demographic Vulnerability sub-index), re-weighted to 100% of the DVI score. This makes their DVI less comprehensive but not zero.
- **226 tracts** have no tracked legacy business. This reflects survey coverage concentrated in East Austin, South Lamar, and downtown — not the absence of culturally significant businesses elsewhere. The Triage lenses (§6) show the counts for reference and do not use them in any rule.

### Temporal Caveats

- **Pre-2005 data** relies on Census decennial snapshots (1990, 2000) with linear interpolation for intermediate years. ACS annual estimates didn't begin until 2005.
- **Nothing is projected.** The data files hold no figures after the latest survey (2020–2024, filed under 2024). Slider years after 2024 show that survey's figures.
- **Tract boundary changes** between censuses make earlier figures estimates wherever a tract was split or merged (130 of 246 tracts at 2000; 104 of 256 at 2010 and 2015). Those rows are flagged `ALLOCATED_FROM_EARLIER_TRACTS` (§1.1). Every census figure in the 2010 and 2015 rows has been rebuilt this way (§1.1). In a tract cut from a larger one, shares and medians are the larger tract's, and counts of residents and homes are its share by land area. That share is rough: in the 92 tracts cut cleanly from one earlier tract, the tract's share of the land and its share of the renter households counted in the next survey differ by a median of 18 points.

### Measurement Limitations

- **Rent burden** is derived from Census/ACS self-reported housing costs — may undercount informal housing arrangements, doubled-up households, or cash rent payments. It counts only renters paying half or more of their income, a small group in a tract-sized sample, so it swings widely between surveys (median change of 8 points between the 2016–2020 and 2020–2024 surveys).
- **Eviction filings** lag actual displacement by 3–6 months (legal process time) and only capture formal filings — informal "cash for keys" agreements and lease non-renewals are not included. The 2020 snap-year rate averages filings over 2016–2020, which includes the 2020 COVID eviction moratorium months — rates for that window are diluted relative to normal years. Renter-household denominators are estimated from ACS housing units × occupancy × renter share, so rates in small or fast-changing tracts carry extra uncertainty. For 2015, the 104 tracts whose boundary changed after 2010 use an estimate of their renter households (§1.1, §12.4).
- **Foreign-born %** has ±2–3 percentage point margin of error in ACS 5-year estimates for small tracts (populations under 2,000).
- **Business data** has selection bias toward historically significant areas in East Austin and downtown where Preservation Austin and community partners have conducted inventories. The tool explicitly notes this: "No Data" in the anchor density badge means no survey coverage, not no culture.
- **Home values** are the census's median value of owner-occupied homes (ACS table B25077). That is what owners told the survey their home would sell for, not an appraisal and not a sale price.

### Aggregation Caveats

- **Neighborhood aggregation** assigns each tract entirely to one neighborhood via centroid matching. Tracts straddling neighborhood boundaries are fully attributed to one side. This is standard practice (used by HUD, Census Bureau) but introduces error at boundaries.
- **Population-weighted averaging** for percentages and rates means small-population tracts (under 500 people) have minimal influence on neighborhood-level metrics. This is methodologically correct but means that a small enclave of a specific community within a larger neighborhood may not be visible in the aggregate.
- **Median averaging** is an approximation. Population-weighted averages of median home values across tracts are not the same as the true median across all homes in the neighborhood. The true median would require household-level microdata, which is not publicly available at the tract level.
- **Temporal misalignment in economics data:** When constituent tracts have different "closest available years" to the slider position, the aggregation uses the most common year across tracts as the reported aggregate year but includes all tracts in the weighted average regardless of their individual closest year. A tract reporting 2014 data may be averaged with tracts reporting 2015 data under a "2015" aggregate label. The offset is typically 1–2 years and is preferable to excluding the tract, which would change the population weights.
- **Narrative callout dilution:** Population change callouts (e.g., "lost 25% of its Black population") are computed from aggregated neighborhood totals, not per-tract. A sharp decline in one tract may be diluted below the 25% threshold when combined with stable tracts in the same neighborhood. Conversely, modest per-tract declines can sum to a threshold-crossing loss at the neighborhood level. Both effects are inherent to aggregation. For tract-level population change analysis, use Census Tracts view.

### Stage Limitations

- **A stage describes an area, not people.** Vulnerable households live in tracts with no stage, and a tract in "continued loss" still has long-time residents.
- **The tests are relative.** "Vulnerable" means well above the five-county region in that year, and "change" means more change than the region. A tract can cross a line because the region moved, not because the tract did.
- **Survey error.** From 2010 on, every figure comes from the American Community Survey, a sample. Tract estimates carry margins of error that this site does not show, and the tests have hard lines. Of 776 year-to-year readings, 614 stay in the same stage, 105 move to a later stage and 57 move back to an earlier one. A single reversal is more likely noise than recovery.
- **Change before 2000 is invisible.** Change is measured from 2000. A place whose vulnerable residents had already left by then reads as "no stage".
- **Home values are self-reported** by owner-occupants, and say nothing about rental housing. Tracts with few owner homes use median rent instead.
- **Boundaries.** Figures from before 2020 are estimates on today's tract boundaries (§3.3). Tracts on the edge of the mapped area are drawn clipped (§4.3) but tested on the whole tract.
- **Not the City's map.** This site's readings agree with the City's 2022 map for about four tracts in five (§3.6). Where they differ, neither is shown to be right.
- **A convention, not a measurement.** The 0.5 line and the "top two fifths" come from the published method, which gives no test of them against measured displacement. Other cities' published methods flag different tracts (§12.1).
- **Two rows are this site's own** (§3.2): vulnerable tracts with no market pattern, and rapid loss.

### Pressure Score Limitations

- The score (§3.8) describes present-day conditions and follows poverty closely. It is not evidence that displacement is happening and it is not used on the map.
- The Affluence Gate is a binary threshold. Regions just below the income or ownership cutoff are scored in full.
- Normalization ceilings compress variation at the extremes. A tract with 60% rent burden and one with 80% both score 100 on that component, and in the 2019–2023 survey about half of all tracts hit the home-value ceiling.

---

## 11. Source Attributions

### Government & Academic Sources

| Source | Data Used | Years | Access |
|--------|-----------|-------|--------|
| U.S. Census Bureau — Decennial Census | Population, race/ethnicity, housing tenure | 1990, 2000, 2010, 2020 | data.census.gov |
| U.S. Census Bureau — American Community Survey | All demographic, economic and housing fields, including home values, rents, unemployment and SNAP participation | 5-year surveys 2006–2010, 2011–2015, 2016–2020 and 2020–2024 | api.census.gov |
| City of Austin — Neighborhood Planning Areas | NPA boundary polygons (95 areas) | Current as of Mar 2026 | data.austintexas.gov (dataset `inrm-c3ee`) |
| City of Austin — Issued Construction Permits | New-construction and demolition building permits, as counts per tract (§4.4). An earlier extract of permit counts and commercial square feet sits in the property file and is shown nowhere | 1990 to December 11, 2026 | data.austintexas.gov (dataset `3syk-w9eu`), fetched Dec 13, 2026 |
| Travis Central Appraisal District — certified appraisal export | Year built, for parcels with a demolition permit that is open or was issued in 2026 (§4.4). Counts per tract on the public site; the year itself only in the presenter's watch list | 2026 (buildings standing on January 1, 2026) | traviscad.org/publicinformation, fetched Dec 13, 2026 |
| City of Austin — Equity-Based Preservation Plan | Policy framework, equity analysis | Adopted Nov 2024 | austintexas.gov |
| BASTA Austin | Eviction filings by census tract and case outcome (received 2026-06-02 extract) | 2014–2025 | bastaaustin.org |

> **Data vintage note:** Eviction figures come from a static BASTA extract dated **June 2, 2026**. BASTA's public-facing eviction dashboard updates dynamically, so values shown there may differ slightly from the rates used in this tool. BASTA uses 2020 census tract boundaries for all years, matching this tool's tract system. Cases that could not be geocoded from court filing addresses (counted as "NO GEOGRAPHY" in the source data) are excluded from tract-level rates.
| UT Austin "Uprooted" Study (Way, Mueller, Wegmann) | The three-part test behind the map's stages: Appendix 3, "Methodology for Mapping Gentrifying Neighborhoods in Austin" | 2018 | sites.utexas.edu/gentrificationproject |
| Lisa Bates, "Gentrification and Displacement Study" (Portland) | The typology the UT study adapts | 2013 | portlandoregon.gov |
| City of Austin — Displacement Risk Areas 2022 | The City's own classification of the same 269 tracts, shown beside each stage and used as a check (§3.6) | 2022 model, retrieved Nov 2026 | data.austintexas.gov (dataset `t8nv-zcp9`) |
| U.S. Census Bureau — 2000 SF3 and ACS 5-year tables for the five-county region | Inputs to the stage tests (§3.1): education, income brackets, median family income, child poverty, home value, rent, college enrollment, group quarters | 2000, 2006–2010, 2011–2015, 2016–2020, 2020–2024 | api.census.gov |
| U.S. Census Bureau — tract relationship files | Carrying 2000 and 2010 tract figures onto 2020 tracts | 2010, 2020 | www2.census.gov/geo |
| Texas Legislature Online | Bill text and history for the state-legislation timeline layer (27 bills, 2006–2025) | 2000–2025 | capitol.texas.gov |

### AISD School Closures Layer

The map's "AISD Closures" overlay shows the 16 Austin ISD campuses closed or consolidated between 2012 and 2026: Allan (2012, charter handoff to IDEA), the 2019-vote "School Changes" round (Pease and Brooke in 2020; Metz and Sims in 2021), the ten campuses approved for closure on November 21, 2025 (effective 2026–27), and Paredes Middle School, closed by a 7–2 board vote on July 30, 2026, weeks before the school year began. Coordinates were geocoded from published campus addresses; closure details and final enrollments come from AISD repurposing pages, the Austin Chronicle, KUT, and Community Impact — each entry carries its source URL in the map popup. Campuses that were proposed but not approved for closure (Maplewood, Palm, Bryker Woods) and programs without standalone buildings (International High School) are excluded. Markers respond to the time slider: solid once the slider passes the closure year, outlined before it.

### State Legislation Timeline Layer

The map's "TX Legislation — Cost of Living" track shows bills passed by the Texas Legislature that materially affected Austin housing costs, property taxes, rents, utilities, or displacement pressure. Each entry was verified against at least one published source (Texas Tribune, Texas Housers, Every Texan, Texas Municipal League, TEA, Texas Comptroller, TTARA, Ballotpedia, Pew, Mercatus). Cost-direction labels ("raises costs" / "lowers costs" / "mixed") follow published Austin-specific analysis, not our own judgment — e.g., homestead-exemption bills are labeled "lowers costs" for homeowners with the caveat that Austin's renter majority receives no direct relief.

Key aggregate sources for this layer:

- **UT Austin "Uprooted" (2018), Part 5** — catalogs displacement-mitigation tools preempted by state law (linkage fees, source-of-income protection, rent control, inclusionary zoning)
- **Every Texan, "Property Tax Compression" (2023)** — traces the 2006→2023 compression/exemption lineage
- **Texas Comptroller, "Property Tax Cuts as Large as Texas" (Fiscal Notes, Dec 2023)** — official retrospective of the 2015–2023 relief packages
- **Mercatus, "Framing Futures" (2025)** — aggregates the 89th Legislature's housing-supply package

Notes: HB 2127 ("Death Star" preemption) was struck down by a Travis County district court in 2023, but the ruling was vacated on appeal in July 2025 and the law is currently in effect. SB 38 (eviction acceleration) passed in 2025 with a January 1, 2026 effective date. SB 2835 (single-stair buildings) took effect September 1, 2025, after Austin had adopted its own single-stair amendment (Council vote April 10, 2025; effective July 10, 2025; up to five stories), so the entry no longer says Austin's adoption is pending. HB 9 (business inventory exemption, approved by voters as Proposition 9 on November 4, 2025) was added in November 2026; its "mixed" label rests on the Texas Tribune's statewide reporting that cities and counties must raise rates or trim budgets to make up the revenue, not on an Austin-specific analysis. Bills that failed, city ordinances, and federal action are excluded; pre-2000 statutes (e.g., the rent-control ban, the 1997 homestead appraisal cap) are excluded as outside the window.

### Community & Organizational Sources

| Source | Data Used |
|--------|-----------|
| Preservation Austin | Grant awards ($284K+ since 2016), merit awards (2022–2026), Legacy Business Month participants (2023–2026), advocacy milestones |
| Six Square Austin African American Cultural Heritage District | Cultural plan, heritage site inventory, AACHD boundary |
| Austin Legacy Business Closure Analysis | Business closure causes, replacement tenants, cultural affiliations |
| Community business inventories | Field surveys, public records (compiled Feb 2026) |

### Sources listed in earlier versions that no figure rests on

Earlier versions of this section, and the site's footer, also named the Travis Central Appraisal District, Zillow, the MLS, the Bureau of Labor Statistics, Eviction Lab, the Texas Justice Court Training Center and the Texas Health and Human Services Commission. A check in November 2026 found no figure in the current data files that comes from any of them: every row of the three files in §1.1 cites the Census Bureau; home values and rents are census medians (ACS B25077, B25064); unemployment is ACS B23025; SNAP participation is ACS B22003; eviction rates are BASTA's. They have been removed from the list. The one Bureau of Labor Statistics table in the code is unverified and unused (§8).

---

*The data is imperfect. Imperfect data, honestly presented, is more valuable than no data at all.*

### Data Pipeline Scripts

| Script | Purpose |
|--------|---------|
| `build_stages.mjs` | Decides the displacement stage of every tract and neighborhood for each census year (§3) and writes `data/stages.js`. Pulls are cached in `data/_cache/census_history/stage_*.json`; `--report` prints the checks against the City's map. Also writes `data/stageLenses.js`, the figures for the Triage lenses (§6). |
| `build_latest_acs.mjs` | Replaces the latest-survey rows of the three census files with one ACS 5-year release (§1.1); `--check` rebuilds the rows already held and lists differences. Also computes that survey's eviction rates from the BASTA extract. |
| `build_light_rail.mjs` | Builds the light rail overlay from Austin Transit Partnership's published route and station layers (§1.2); downloads are cached in `data/_cache/light_rail/`. |
| `rebuild_census_history.mjs` | Rebuilds 2000, 2010 and 2015 population, race, owner share and rent burden from census tables (§1.1). Shares its census helpers with `build_stages.mjs` (`scripts/lib/census.mjs`). |
| `rebuild_acs_history.mjs` | Rebuilds every other census figure in the 2010 and 2015 rows from the survey tables, checks the 2020 rows against theirs, and recomputes the 2015 eviction rates (§1.1). Runs second in `npm run build:history`; `--dry` reports without writing. Pulls are cached in `data/_cache/census_history/history_acs_*.json`. Running both rebuild scripts again on unchanged tables changes nothing, timestamps included. |
| `fill_census_gaps_v2.py` | Backfills historical Census/ACS data using tract crosswalking (2000→2010→2020). Superseded for the 2000, 2010 and 2015 rows by the two rebuild scripts; if it is ever re-run, run `npm run build:history` afterwards. |
| `fill_demographic_history.py` | Chains crosswalks for deep history + interpolates 2005 from 2000/2010 |
| `extract_permits.py` | Extracts new construction permits and commercial sqft from COA 1.5GB permit CSV |
| `merge_permits_and_evictions.py` | Merges permit data and tract-level eviction rates into phase1_output JSONs |
| `prepare_basta_evictions.py` | Converts BASTA filing counts to rates: filings averaged over ACS-aligned windows (2015←2014–15, 2020←2016–20) ÷ estimated renter households (occupied units × renter share) × 100. Tracts with <30 renter households excluded. The latest survey's rates (2024←2020–24) are computed the same way by `build_latest_acs.mjs`. The 2015 rates were recomputed in November 2026 by `rebuild_acs_history.mjs`, which estimates renter households where a tract's boundary changed (§1.1). |
| `geocode_businesses_google.py` | Geocodes business locations to rooftop precision via Google Maps API |

---

## 12. Where the Formulas Come From

Every formula on the site is one of three kinds: taken from published work, taken from an agency's guidance or definition, or this site's own. This section says which is which. For published formulas it names the source and the place in it. For this site's own it gives the reason and says what has not been tested. [METHODOLOGY_AT_A_GLANCE.md](METHODOLOGY_AT_A_GLANCE.md) carries a one-line source note under each formula.

### 12.1 The stage method and where it has been used

The three tests and the stage table (§3) were not designed for this site. They come from a line of published work:

| Work | What it contributed |
|------|---------------------|
| Freeman (2005), *Urban Affairs Review* | The starting point. Bates writes that her assessment "follows the method developed by Lance Freeman" and that it "has been used in several analyses since then". |
| Bates (2013), for the City of Portland | The three dimensions (vulnerable residents, demographic change, housing market), the three market patterns (adjacent, accelerating, appreciated), "high" as the top two fifths, and the six-stage table (her Table 1). Vulnerable meant at least 3 of 4 factors above fixed citywide thresholds. |
| City of Portland (2018) | An update by city staff that, in the City's words, "builds off the previous work conducted by Dr. Lisa Bates". |
| Way, Mueller and Wegmann (2018), *Uprooted*, for the City of Austin | The version this site follows. It kept Bates's stage table ("follows the Bates method precisely") and changed three things: a fifth vulnerability factor, children in poverty, added "in response to input from Austin city council members and staff"; comparison with the five-county region, not the city alone; and z-scores with a 0.5 line in place of fixed thresholds. |
| City of Austin staff (2019, 2020, 2021, 2024) | Re-ran the UT analysis and simplified the categories into Vulnerable, Active, Chronic and Historic displacement risk (*Displacement Risk Areas*, §3.6). |

**Why this method was chosen for this site.** It was written for Austin and commissioned by the City. Its appendix gives every step, so it can be reproduced from public census tables. The City publishes its own results for the same tracts, so this site's working can be checked against them (§3.6). And its stages are what the map's earlier labels claimed to show (§3). No other method was run on this site's data for comparison.

**Published does not mean proven.** Bates describes her indicators as "ground-truthed" with planning staff and reviewed by city staff and expert groups. Neither study's methods section reports a test against measured displacement. The UT project's methodology page gives no basis for the 0.5 line or for "top two fifths", and reports no sensitivity analysis. Preis, Janakiraman, Bob and Steil (2021) applied four cities' methods, Portland's among them, to Boston: the methods flagged between 25 and 119 of 180 tracts, and all four agreed on seven. The thresholds are conventions that planners have found useful, not measurements. A different published method would color some tracts differently.

### 12.2 Formulas taken from published work

"Appendix 3" is Appendix 3 of *Uprooted*. Section numbers in the first column are those of METHODOLOGY_AT_A_GLANCE.md.

| Formula | Source | Followed exactly? |
|---------|--------|-------------------|
| Five vulnerability shares (1.1) | Renters, people of color, adults without a bachelor's degree and households under 80% of median family income: Bates (2013), Appendix A. Children in poverty: added by the UT study. Appendix 3, Vulnerability, step 1 | Yes, except how lower-income households are counted (§12.4) |
| Low-income line at 80% of the area's median family income (1.2) | Bates, Appendix A; Appendix 3, step 1. Both use HUD's figure | The line, yes. The count, no (§12.4) |
| Comparing with the five-county region (1.3) | The UT study. Its methodology page calls this "a departure from the original Bates method" | Yes |
| z-score and the weighted spread (1.3) | Appendix 3, Vulnerability, step 3, which gives the spread as a spreadsheet formula | Yes, term for term |
| "Well above" = z over 0.5; vulnerable = 3 of 5 (1.4) | Appendix 3, Vulnerability, step 4 | Yes |
| Four change measures; changed = 2 of 4 over 0.5 and an average of 0.5 or more (1.5) | Measures: Bates, Appendix A (she used household income; the UT study uses family income). Rule: Appendix 3, Demographic Change, steps 6 to 8 | Yes |
| Home value ranked in fifths, "high" = top two fifths; accelerating, appreciated, adjacent; rent where home values are missing (1.6) | Bates, Appendix A, section 3; Appendix 3, Housing Market Change, steps 5 and 6 | Yes, except the base year for "appreciated" (§12.4) |
| Stage table, six rows (1.7) | Bates (2013), Table 1, p. 31; reproduced by the UT study | Yes. Two further rows are this site's own (§12.4) |
| Carrying earlier figures onto later boundaries by weights (1.9) | Appendix 3, Demographic Change, steps 4 and 5, using the crosswalk of Brown University's Longitudinal Tract Database (Logan, Xu and Stults 2014) | The arithmetic, yes. The crosswalk files differ (§12.4) |
| A county-weighted regional figure where the census gives none (1.2) | Appendix 3, Demographic Change, step 1 | Yes; used for 2000 only |

**The table as the City applies it.** The City's 2022 file carries its three test results beside each tract's type, so the table can be checked against practice. All 60 of its tracts in the five vulnerable rows carry exactly the type Bates's table gives (29 Susceptible, 22 Early: Type 1, 1 Early: Type 2, 2 Dynamic, 6 Late).

**The continued-loss row.** The sources word its middle condition in three ways. Bates's table says "Has % white and % with BA increasing", and her Appendix A defines both against the citywide change. The UT methodology page says "an above average increase in white and college-educated people". Appendix 3 says only "increasing". The City's file shows which reading is in use. Of its tracts that are not vulnerable and have an appreciated market, all 14 with demographic change are Continued Loss. Of the 13 without, 5 are Continued Loss and 8 are not. In this site's figures the white share of those 5 is level or rising (−0.1 to +20.1 points; one has no figure), and it falls in all 8 of the others (by 4.5 to 21.5 points). Four of those eight beat the region's change on both shares and are still not Continued Loss, so "increasing" is not being read as "more than the region". The rule in use is: demographic change, or white share and bachelor's share both up. That is the rule this site uses. Reading "increasing" as "more than the region's change" would add two tracts to continued loss in 2023 (Riverside 14.03 and Highland 15.03), neither of which the City classifies that way.

**Rapid loss.** The same file suggests the City's rapid-loss rule is wider than this site's (§3.2). Of its 22 tracts that are not vulnerable, have an accelerating market and carry all three readings, 11 are Rapid Loss, 9 of them with no demographic change. This site also requires that the tract was vulnerable in 2000 and shows demographic change, so that a place is not drawn in the map's darkest color without measured change from a vulnerable starting point. The effect is that some tracts the City shows as rapid loss have no stage here.

### 12.3 Agency guidance and standard definitions

| Choice | Source |
|--------|--------|
| The Triage "recent shift" compares the 2011–2015 and 2020–2024 surveys, which share no interviews (§6.1). The site also keeps one row per survey period and does not hold two overlapping surveys side by side (§1.1) | U.S. Census Bureau, *Comparing ACS Data*: compare non-overlapping 5-year estimates; do not compare overlapping ones |
| Rent burden counts renters paying 50% or more of income (§1.1) | The highest band the Census Bureau publishes in table B25070. Housing agencies commonly call it severe cost burden |
| The 60th percentile is found by straight-line interpolation between ranked values | The spreadsheet function `PERCENTILE.INC`, named in Appendix 3, Housing Market Change, step 6 |

### 12.4 Formulas and choices that are this site's own

None of these comes from research. Each was a judgment made while building the site.

**In the stage tests**

| Choice | Why | Not tested, or the effect |
|--------|-----|---------------------------|
| Lower-income households counted from the 16 census income brackets, splitting the bracket the line falls in evenly (§3.7) | HUD's tables, which both studies use, are not published for every survey year shown here | Assumes incomes are spread evenly inside a bracket, and does not adjust for household size as HUD does. Agreement with the City on "vulnerable" is 86% (§3.6) |
| A reading for each of four surveys, each against 2000 (§3.3) | The map has a year slider | Readings from sample surveys can reverse: 57 of 776 do (§10) |
| "Appreciated" tests the 2000 value, not the 1990 value | The site holds no 1990 figures. Appendix 3's own spreadsheet formula also tests 2000 | Places that appreciated in the 1990s can be missed |
| Census Bureau relationship files in place of the Longitudinal Tract Database; 2010 to 2020 by land area (§3.3) | The site's tracts are 2020 tracts, and land area is the only measure that file carries | Land area is a poor guide where people are unevenly spread within a tract |
| Not scored: under 500 residents, half or more students, half or more in group quarters, or fewer than 3 measures (§3.4) | The UT study left out five tracts by hand; a rule can be applied to every year | The 500 and the one-half are round numbers. The rule leaves out the airport, the UT campus and the West Campus tracts, as the study did, plus two more small or group-quarters tracts and, in some years, student-apartment tracts. Camp Mabry is not singled out |
| No share on fewer than 50 people or homes | To keep a handful of survey responses from deciding a test | 50 is a round number |
| "Vulnerable" for a vulnerable tract with no published market pattern; "rapid loss" (§3.2) | The first test is met; the City groups rapid loss with continued loss | The City's rule for rapid loss is not published, and its file suggests it is wider than this site's (§12.2) |
| "Touches" = boundaries within about 15 m | Shapes drawn from simplified boundaries do not meet exactly | |
| A neighborhood is tested on its combined figures; medians averaged by residents (§3.5) | A stage is a category and cannot be averaged | An average of medians is not the true median of the combined area |
| Percent agreement with the City's map (§3.6) | The plainest check available | Agreement is not accuracy: the two share a method |

**Beside the stage**

| Choice | Why | Not tested, or the effect |
|--------|-----|---------------------------|
| Change in the Black and Hispanic share of residents as the headline measured change | It names the communities the site is about. The published test uses the white non-Hispanic share, which moves the opposite way except where other groups change | A share can fall because others moved in, without anyone leaving |
| "Nearby" = within 0.012 degrees (about 1.3 km) of a tract's center | Set when the Preservation Austin layer was first built, in March 2026. The project's history records no basis for the figure | See the table below |
| Dollar changes in nominal dollars (§8) | | Overstates real change over long periods |

How the Equity lens's counts (§6.3) move with the radius:

| Radius | Vulnerable residents (64 tracts) with a listing nearby | Continued loss (29) | No stage (168) |
|--------|--------------------------------------------------------|---------------------|----------------|
| 0.7 km | 4 | 12 | 20 |
| 1.0 km | 5 | 13 | 27 |
| **1.3 km** | **6** | **16** | **39** |
| 1.7 km | 9 | 18 | 47 |
| 2.0 km | 12 | 21 | 55 |
| 2.7 km | 23 | 25 | 64 |

The counts depend on the radius. The pattern does not: at every radius, listings lie near a far larger share of continued-loss tracts than of tracts where vulnerable residents live.

**In the census files**

| Choice | Why | Not tested, or the effect |
|--------|-----|---------------------------|
| A tract drawn from several earlier tracts takes the weighted average of their medians. This is applied to median age, household income and the Gini index as well as to the three medians the stage tests use (§1.1) | Appendix 3 carries its medians this way. The same arithmetic is used for the rest so that one rule covers every median in a row | An average of medians is not the median of the combined area, and the Gini index is not a median at all. It applies to 9 tracts |
| 2015 eviction rate where a tract's boundary changed: renter households are estimated by sharing the earlier tract's count among today's tracts in proportion to their 2016–2020 renter households (§1.1) | The filings are on today's boundaries and the survey is not. The approach is target-density weighting (Schroeder 2007). Schroeder and Van Riper (2013) report that it is generally more accurate than sharing by area, and that it can give large errors in some settings | Tested on the 104 tracts against each tract's own later rate (2016–2019 filings over 2016–2020 renter households). Half of the estimates were within a factor of 1.54 of the later rate. Sharing the earlier count by land area scored 1.82, and the figures the file held scored 2.38. Giving every piece its parent's rate also scored 1.54, but it hides what the filings show: tract 450, with about 5 filings a year, would have shown 24 per 100 renter households, and its own filings give 1.4. Tracts whose boundary did not change scored 1.42, which is how far a rate moves between periods with nothing estimated. The method assumes renters were spread among the pieces in 2011–2015 as they were in 2016–2020 |
| Where several earlier tracts and several of today's tracts overlap, the earlier counts are added and shared among all of today's tracts in the group | Target-density weighting is defined for one earlier area at a time, and a later count on today's boundary cannot be split between two earlier tracts | Applies to 18 of the 104 tracts |
| A piece under 0.5% of an earlier tract is ignored; a piece under 2% is not counted as a source when a row is described as "same boundary" | To keep slivers left by redrawn lines from counting as boundary changes | Both are round numbers |

**In the presenter tools**

| Choice | Why | Not tested, or the effect |
|--------|-----|---------------------------|
| Triage "recent shift": the rule of test 2 applied between two later surveys (§6.1) | To ask where change is moving now with a rule readers already know from the map | The published rule was written for change since 2000. Its use over eight years is this site's extension |
| Triage groups and the questions attached to them (§6) | To sort places for discussion without a score | The groups are definitions, not findings |
| Rank of the rise in value, 0 to 100 | A way to draw the published "top two fifths" line on one axis for home values and rents alike | |
| Pressure score: three sub-indices weighted 35/35/30, eight components, fixed ceilings (§3.8) | Built in early 2026 as the site's first index. The project's history records no source for the weights or the ceilings | It follows present-day poverty far more closely than measured change (§3), which is why it no longer colors the map. Several ceilings do not sit where the earlier text said (§3.8) |
| Anchor density = open ÷ (open + closed) tracked businesses | A simple survival ratio | Reflects where businesses were inventoried (§1.2) |

**In the City permits layer (§4.4)**

| Choice | Why | Not tested, or the effect |
|--------|-----|---------------------------|
| Which permits count: building permits with work class "New" or "Demolition"; void, withdrawn, cancelled, aborted and pending left out | To count approvals to build or to tear down, and nothing that was never authorized | Remodels and additions are left out, though they are also reinvestment. Expired permits are kept: the City approved them, and whether the work happened is unknown |
| "Still open" = status Active on the day of the fetch | The plainest reading of approved and not finished | A permit can sit Active long after work stops |
| A permit belongs to the tract whose drawn shape holds its point | The same shapes the map and the address search use | The drawn shapes are simplified by about 2 m, so a permit on a tract's edge can land next door |
| Points missing from the City's file are filled from an earlier download, then from the Census geocoder | The City's own earlier point is the best substitute; the geocoder is the fallback | The geocoder misses new streets, so new construction in 2026 is undercounted most on the edges of the city (§4.4) |
| Circle radius = 0.75 × √homes, 3.2 × √demolition permits, or 2.4 × √home remodel permits, held between 4 and 28 pixels | Area in proportion to the count, on a scale that fits each measure's range | The three scales differ, so circles of one size in two views do not mean the same number. Tracts above about 1,400 homes or 77 demolition permits share the largest circle |
| Demolition figure in the place panel: permits in the five full years before the file's last year, per 1,000 homes in the latest survey; no rate under 100 homes | Five years to steady a small count and to sit close to the survey's own five years; homes because a count alone favors large tracts | The permit years (2021 to 2025) and the survey years (2020 to 2024) do not match exactly. The count includes permits that expired and partial demolitions. Other windows were not tried |
| Watch list: open demolition permits within 100 m of a tracked place that has a house-number address | About one city block: close enough to be the same building or its neighbor | Distance is between two points, each of which can be tens of metres off. A 50 m rule lists 2 permits and a 200 m rule several times as many as 100 m does, so the list's length is the rule's doing |
| Building age = the earliest year built on the parcel; old = 50 years or more | A parcel's record does not say which building a permit is for, so the oldest is taken; 50 years is the usual minimum age for the National Register of Historic Places (National Park Service) | Overstates age where an old outbuilding stands beside a newer house. The 50-year line is a convention, and a building's age says nothing of its significance |
| Home remodels = residential building permits for a remodel, an addition, or both; commercial left out | To count work on homes, not tenants fitting out offices and shops | A large apartment renovation filed as commercial is missed. A permit for a new bathroom and one for a whole-house rebuild count the same; the declared job value, present on about half, is not used |

### 12.5 References

- Bates, Lisa K. (2013). *Gentrification and Displacement Study: Implementing an Equitable Inclusive Development Strategy in the Context of Gentrification.* Commissioned by the City of Portland, Bureau of Planning and Sustainability. Typology: section 4 and Table 1 (p. 31). Methods: Appendix A (pp. 59–62).
- City of Austin. *Displacement Risk Areas 2022.* data.austintexas.gov, dataset `t8nv-zcp9`.
- City of Portland, Bureau of Planning and Sustainability (2018). *Gentrification and Displacement Neighborhood Typology Assessment.* portland.gov/bps/gentrification-and-displacement-studies.
- Freeman, Lance (2005). "Displacement or Succession? Residential Mobility in Gentrifying Neighborhoods." *Urban Affairs Review* 40(4): 463–491. Cited here as Bates's stated starting point; not read for this site.
- Logan, John R., Zengwang Xu and Brian J. Stults (2014). "Interpolating U.S. Decennial Census Tract Data from as Early as 1970 to 2010: A Longitudinal Tract Database." *The Professional Geographer* 66(3): 412–420. The crosswalk the UT study used; not used by this site.
- Preis, Benjamin, Aarthi Janakiraman, Alex Bob and Justin Steil (2021). "Mapping gentrification and displacement pressure: An exploration of four distinct methodologies." *Urban Studies* 58(2): 405–424. Figures quoted from the abstract.
- Schroeder, Jonathan P. (2007). "Target-Density Weighting Interpolation and Uncertainty Evaluation for Temporal Analysis of Census Data." *Geographical Analysis* 39: 311–335. The method behind the 2015 renter-household estimate (§12.4). Cited from Schroeder and Van Riper (2013); not read for this site.
- Schroeder, Jonathan P. and David C. Van Riper (2013). "Because Muncie's Densities Are Not Manhattan's: Using Geographical Weighting in the EM Algorithm for Areal Interpolation." *Geographical Analysis* 45(3): 216–237. Consulted as the author manuscript on PubMed Central (PMC3956703), November 2026, for its description of target-density weighting and its comparison with weighting by area.
- U.S. Census Bureau. *Comparing ACS Data.* census.gov/programs-surveys/acs/guidance/comparing-acs-data.html. Read November 2026.
- Way, Heather, Elizabeth Mueller and Jake Wegmann (2018). *Uprooted: Residential Displacement in Austin's Gentrifying Neighborhoods, and What Can Be Done About It.* University of Texas at Austin. Appendix 3, "Methodology for Mapping Gentrifying Neighborhoods in Austin" (pp. 133–148), and the project's Gentrification Mapping Methodology page, sites.utexas.edu/gentrificationproject.
