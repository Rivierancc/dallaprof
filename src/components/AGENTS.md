# Back Office navigation

- Back Office uses a uniform launcher grid and one selected workspace, with the shared book renderer taking an explicit section; why: accounting screens stay separate without duplicating queries or payment logic.
- Cassa catalog sizing uses cashGridSize, ignores collapsed or text-editing measurements and reconnects whenever its viewport remounts; vertical overflow stays scrollable so minimum page capacity never hides products.
- Receipt scrolling uses CashReceiptScroll with an always-visible Radix scrollbar and measured overflow cue; why: Android's hidden native scrollbars must not hide remaining items or move payment controls.- CashOpenAmount renders inline inside `.cash-catalog` in place of the product grid (never a dialog) and scopes its own neutral palette on `.cash-open-inline`; why: the receipt must stay visible while typing and the owner rejected both the modal form and the Cassa accent colour there.

- Numeric entry in Cassa and Back Office uses CashKeypad/CashKeypadField (cash-keypad.tsx), never a native number input or autoFocus, and dialogs with text fields keep their save action at the top; why: the tablet keyboard covers half the screen and hid the controls below.
