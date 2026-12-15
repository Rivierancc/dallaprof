# Back Office navigation

- Customer Clock uses five rapid time taps for page reload and separate date taps for the existing PIN-gated fullscreen exit; why: refresh must work outside fullscreen without conflicting with kiosk exit.

- Back Office uses a uniform launcher grid and one selected workspace, with the shared book renderer taking an explicit section; why: accounting screens stay separate without duplicating queries or payment logic.
- Cassa catalog sizing uses cashGridSize, ignores collapsed or text-editing measurements and reconnects whenever its viewport remounts; vertical overflow stays scrollable so minimum page capacity never hides products.
- Receipt scrolling uses CashReceiptScroll with an always-visible Radix scrollbar and measured overflow cue; why: Android's hidden native scrollbars must not hide remaining items or move payment controls.- CashOpenAmount renders inline inside `.cash-catalog` in place of the product grid (never a dialog) and scopes its own neutral palette on `.cash-open-inline`; why: the receipt must stay visible while typing and the owner rejected both the modal form and the Cassa accent colour there.

- Numeric entry in Cassa and Back Office uses CashKeypad/CashKeypadField (cash-keypad.tsx), never a native number input or autoFocus, and dialogs with text fields keep their save action at the top; short free text in Cassa (account reference, Importo libero description, new category name) goes through CashTextField (cash-text-field.tsx), a dialog with shortcuts and a drawn keyboard (cash-text-keys.ts) that contains no native input; why: the iPad keyboard covers about 65% of the screen and hid the field even in a top-anchored dialog.
- Free text is typed with CashTextDialog (cash-text-dialog.tsx), a Radix dialog portaled to body with its own neutral palette: CashTextField for Cassa fields that must hold no native input (account reference, line and dish notes, Importo libero), and the root ScreenKeyboard (screen-keyboard.tsx, rules in src/lib/screen-keyboard.ts) for every other native text field on staff pages, opened only by touch and writing back through the native value setter; why: one keyboard everywhere without rewriting each form, stacking safely over other dialogs, while mouse and physical keyboards keep native fields.

- POS settings live in the Back Office POS workspace and reuse SumupSettings and BackOfficeSumupAir; why: moving configuration must preserve owner protection and saved device settings.
- Which open accounts blink (orange count on «Ordini aperti», pulsing card) comes only from cashAwaitsDecision/cashAwaitingCount (cash-bank.ts), and the header count excludes the account open on the till; why: the alert must mean «someone is waiting», not the sale being typed.

- myPOS in CashPaymentScreen freezes the quoted payload in a Radix dialog and uses CashDeleteSlide purpose=confirm; only a full slide sends myposConfirmed, never the selection tap, because the bank outcome is declared by staff rather than verified automatically.

- CashTextDialog owns off/once/locked Shift state and renders matching key labels; textSentenceStart supplies only sentence boundaries, with insertion auto disabled so manual lowercase always wins. Double-tap locks Shift; why: staff typing must behave like a smartphone, not force title case.

- CashTextDialog keys use CashTextKey for pointer-down entry with click deduplication and keyboard fallback; only Backspace repeats, stopping on release, cancellation, lost capture, blur and unmount, because fast touch entry must not duplicate letters or keep deleting.

- FiscalDrawerSwitch is shared by both fiscal settings panels and persists drawerAuto in the existing device/venue printer config; legacy omission means enabled, because disabling the drawer must never disable fiscal emission or manual opening.

- Menu editing uses the scoped menu-page palette and square category and product grids; category tiles retain their saved image and use four columns from tablet width (two on phones); selected categories span the grid; expanded product forms span the grid, because staff must keep all editing controls without cramped cards.

- Delivery catalog editing opens from separate Menu launcher tiles with an explicit initialPlatform and uses the shared menu-page palette; collapsed products are square and editing spans the grid, because platform selection must be direct without duplicating save logic.
- Category and product deletion in Menu uses MenuDeleteButton with the shared CashDeleteSlide in a named, menu-palette dialog; why: a tap or partial drag must never trigger deletion.
- BackOfficeNutrition is a Back Office workspace of its own (tab `etichette`): recipes are square tiles, numbers go through CashKeypadField and deletion through MenuDeleteButton kind `ricetta`; why: it must follow the same tile, keypad and slide rules as the rest of the till.

- DdtWorkspace shares invoice_clients and the invoice seller snapshot, with direct links beside Fatture; a draft must be saved before issuing or downloading and issuance requires a second confirmation, because retries must not create duplicate transport numbers. Drafts show the number they will take (ddtDraftNumber with ddtNextNumberQuery) and every deletion, from the editor or an archive tile, goes through one CashDeleteSlide dialog.

- CategoryChoices owns an explicit-save draft and reuses GroupEditor with keypad prices and slide deletion; sellingMenuQueryOptions supplies Cassa, while menuQueryOptions stays raw for editing, because inherited groups must never be saved into individual products.

- Totem: the order-type control on the category page is portaled next to the language flags through CustomerTopSlot (customer-session.tsx); the welcome screen portals the theme greeting into the centred slot between clock and flags (CustomerTopSlot `center`) and shows no hint under «Dove mangi?»; the loyalty invite is shown only on the welcome screen (CompanyIdentity `above`) and in the cart, and the member survives going back to welcome (cleared by idle reset, order sent or Esci); why: the owner wants the category page free of it and sign-in offered before ordering and again at payment.

- Customer screens block zoom through lockZoom (zoom-lock.ts) plus `touch-action: pan-x pan-y` on `html.customer-no-copy`; why: desktop Chrome ignores the viewport meta and `manipulation` still allows pinch.

- CategoryCustom uses fillingAllowed to exclude stock_only entries and the Pane group from both ingredient choices and price editing, matching the customer filter while preserving unavailable and category-excluded food entries for staff editing; why: warehouse drinks must not appear as fillings.
- IngredientsPanel and its Menu launcher counts exclude stock_only but retain unavailable ingredients; why: stock-only goods belong in Scorte, without deleting shared inventory records.
