# Back Office navigation

- Back Office uses a uniform launcher grid and one selected workspace, with the shared book renderer taking an explicit section; why: accounting screens stay separate without duplicating queries or payment logic.
- Receipt scrolling uses CashReceiptScroll with an always-visible Radix scrollbar and measured overflow cue; why: Android's hidden native scrollbars must not hide remaining items or move payment controls.