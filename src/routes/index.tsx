import { HereIcon, TakeawayIcon, OffersIcon, CartIcon } from "@/components/compat-icons";
import { Screensaver } from "@/components/screensaver"
import { TotemPranks } from "@/components/totem-pranks"
import { venuePageTitle } from "@/lib/page-title";
import { useRestaurantOnly } from "@/lib/venue-mode";
import { Link as SalaLink } from "@tanstack/react-router";
import { ThemeGreeting } from "@/components/theme-layer"
import { gateFlags } from "@/lib/gate"
import { createKioskOrder } from "@/lib/menu.functions"
import { CompanyIdentity } from "@/components/company-identity"
import { BannerView, useBanner, bannerQueryOptions } from "@/components/display-banner"
import { ALLERGENS, ALLERGENS_TITLE, FROZEN_TEXT, dishInfo, infoFlags } from "@/lib/allergens"
import { cleanFilters, dishMatches, filtersOn } from "@/lib/food-filters"
import { categoryIcon, cleanCategoryLayout, cleanTotemCategoryGroups, totemDisplayCategories, totemGroupCategories, totemGroupDishLayout, TOTEM_GROUP_PREFIX, totemGroupId, SIDEBAR_STYLE, TILE, dishLayoutFor, DISH_TILE } from "@/lib/category-layout"
import { dishPhotoFrameWidth } from "@/lib/category-layout"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { customerMenuQueryOptions, type Category, type CartItem, type CartEdit, type Product, type Ingredient, euro, ingredientLabel, ingredientOff, customIngredients } from "@/lib/menu"
import { useQuery } from "@tanstack/react-query"
import { isTotemPausedByCash, licenseQueryOptions, realOrders } from "@/lib/license"
import { useCustomer } from "@/lib/customer-context"
import { CustomerTopSlot } from "@/components/customer-session"
import { Button } from "@/components/ui/button"
import { suggestionLimit, suggestionCount, suggestionsFit, suggestionCountCopy, suggestedBasePrice } from '@/lib/suggestion-limit'
import { basePrice, canAddExtra, groupsValid, isCombo, menuName, removableOf, suggestPrice } from "@/lib/options"
import { LoyaltyDialog, loyaltyCopy, type Member } from "@/components/loyalty-kiosk"
import { forgetKioskMember, getLoyalty } from "@/lib/loyalty.functions"
import { discountFor } from "@/lib/loyalty"
import { playBirthdaySong } from "@/lib/sounds"
import { productOf, splitMenu } from "@/lib/order-lines"
import { copy, translatedFor, customTitleFor, descriptionFor, orderPayload } from "@/lib/customer"

export const Route = createFileRoute("/")({
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle("Totem", matches) },
      { name: "description", content: "Ordina al totem: mangia qui o asporto, poi paga alla cassa." },
      { property: "og:title", content: venuePageTitle("Totem", matches) },
      { property: "og:description", content: "Ordina al totem: mangia qui o asporto, poi paga alla cassa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Totem,
})

function Totem() {
  const { data: license } = useQuery(licenseQueryOptions)
  const restaurantOnly = useRestaurantOnly()
  if (restaurantOnly) return (
    <main className="grid min-h-dvh place-items-center p-10 text-center">
      <div><p className="font-display text-7xl text-accent"><HereIcon /> Servizio al tavolo</p>
      <p className="mt-6 text-3xl text-muted-foreground">In questo locale le ordinazioni le prende il cameriere.</p>
      <SalaLink to="/sala" className="tap mt-10 inline-block rounded-2xl bg-primary px-8 py-4 text-3xl font-bold text-primary-foreground">Apri la sala camerieri</SalaLink></div>
    </main>
  )
  if (license?.state === "expired") return (
    <main className="grid min-h-dvh place-items-center p-10 text-center">
      <div><p className="font-display text-7xl text-accent">Sistema momentaneamente non disponibile</p>
      <p className="mt-6 text-3xl text-muted-foreground">Contattare il gestore</p></div>
    </main>
  )
  if (isTotemPausedByCash(license)) return <TotemCashStandby />
  return <>
    {license?.state === "demo" && license.demo.badge && <div className="pointer-events-none fixed bottom-3 left-3 z-50 rounded-full bg-accent px-4 py-1 font-display text-xl text-accent-foreground">Modalità dimostrativa</div>}
    <Screensaver />
    <TotemPranks />
    <TotemMain simulate={!!license && !realOrders(license)} limit={license?.state === "demo" ? license.demo.max_products : null} />
  </>
}

function TotemCashStandby() {
  const { reset } = useCustomer()
  useEffect(() => { reset() }, [])
  return (
    <main
      role="region"
      aria-label="Totem in standby a cassa chiusa"
      className="fixed inset-0 z-[10000] select-none bg-[#050608] text-white/25"
    >
      <SalaLink
        to="/admin"
        className="absolute right-6 top-6 rounded-full px-4 py-2 text-lg text-white/25 opacity-25 transition-opacity hover:opacity-90 focus:opacity-90"
      >
        🔒 Personale
      </SalaLink>
    </main>
  )
}

function TotemMain({ simulate, limit }: { simulate: boolean; limit: number | null }) {
  const { data: bannerSettings } = useQuery(bannerQueryOptions)
  const catLayout = cleanCategoryLayout(bannerSettings)
  const totemGroups = cleanTotemCategoryGroups(bannerSettings)
  const cartLift = Math.min(20, Math.max(0, Number(bannerSettings?.["cart_lift"] ?? 4) || 0))
  const tile = TILE[catLayout.size]!
  const sb = SIDEBAR_STYLE[catLayout.sidebarSize + 1]!
  const { data, isLoading } = useQuery(customerMenuQueryOptions)
  const [demoDone, setDemoDone] = useState(false)
  const queryClient = useQueryClient()
  const { language, orderType: dineOption, setOrderType: setDineOption } = useCustomer()
  const t = copy[language]
  const navigate = useNavigate()
  const [orderError, setOrderError] = useState("")
  const [activeCat, setActiveCat] = useState<string | null>(null)
  // Ultima categoria aperta: la striscia torna centrata lì quando si esce dai piatti.
  const [lastCat, setLastCat] = useState<string | null>(null)
  useEffect(() => { if (activeCat) setLastCat(activeCat) }, [activeCat])
  const [cart, setCart] = useState<CartItem[]>([])
  const [custom, setCustom] = useState<Product | null>(null)
  const [startDish, setStartDish] = useState<string | null>(null)
  const [showCart, setShowCart] = useState(false)
  const [foodFilter, setFoodFilter] = useState<string | null>(null)
  const [compose, setCompose] = useState<Category | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const lib = data?.ingredients ?? []
  const { reset: resetCustomer } = useCustomer()
  const idle = Number(useBanner().idle ?? 60)

  const products = useMemo(() => {
    const all = data?.products ?? []
    if (limit == null) return all.filter((p) => !p.sold_out)
    // Demo: solo i primi N piatti, nell'ordine delle categorie
    const catPos = new Map((data?.categories ?? []).map((c, i) => [c.id, i]))
    const allowed = new Set([...all].sort((a, b) => (catPos.get(a.category_id) ?? 999) - (catPos.get(b.category_id) ?? 999)).slice(0, limit).map((p) => p.id))
    return all.filter((p) => !p.sold_out && allowed.has(p.id))
  }, [data, limit])
  const categories = (data?.categories ?? []).filter((c) => limit == null || products.some((p) => p.category_id === c.id))
  const displayCategories = totemDisplayCategories(categories, totemGroups)
  const groupIdForCategory = (id: string) => {
    const i = totemGroups.findIndex((g) => g.categoryIds.includes(id) && totemGroupCategories(categories, g).length >= 2)
    return i >= 0 ? totemGroupId(i) : id
  }
  const featured = useMemo(() => products.filter((p) => p.is_featured).slice(0, 3), [products])
  const [suggestSeen, setSuggestSeen] = useState(false)
  const [offerPick, setOfferPick] = useState(false)
  const maxSuggestions = suggestionLimit(bannerSettings)
  const selectedSuggestions = suggestionCount(cart)
  // Prodotti suggeriti: prezzo d'offerta ricalcolato sulla spesa del resto del carrello.
  const spent = cart.filter((i) => !i.offer).reduce((s, i) => s + i.price * i.qty, 0)
  const priced = cart.map((i) => {
    const p = i.offer ? products.find((x) => x.id === i.productId) : undefined
    return p ? { ...i, price: Math.round((suggestPrice(p.price, p.suggest, spent) + i.price - p.price) * 100) / 100 } : i
  })
  const total = priced.reduce((s, i) => s + i.price * i.qty, 0)
  const suggestions = products.filter((p) => p.suggest.on && !cart.some((i) => i.productId === p.id))
  const openCart = () => { if (!suggestSeen && suggestions.length && suggestionsFit(cart, maxSuggestions, 1)) { setSuggestSeen(true); setShowSuggest(true) } else setShowCart(true) }
  const [showSuggest, setShowSuggest] = useState(false)
  useEffect(() => {
    if (showSuggest && maxSuggestions > 0 && selectedSuggestions >= maxSuggestions) {
      setShowSuggest(false)
      setShowCart(true)
    }
  }, [showSuggest, maxSuggestions, selectedSuggestions])
  // Cliente registrato: riconosciuto solo in questo locale; sconto più alto tra fedeltà, benvenuto e compleanno.
  const { data: loyalty } = useQuery({ queryKey: ["loyalty"], queryFn: () => getLoyalty(), staleTime: 30_000 })
  const [member, setMember] = useState<NonNullable<Member> | null>(null)
  const [askMember, setAskMember] = useState(false)
  // Uscita del cliente: sparisce dallo schermo e anche dalla memoria del Totem, così nessun ordine successivo eredita il suo sconto.
  const leaveMember = () => { setMember(null); void forgetKioskMember({ data: gateFlags() }).catch(() => undefined) }
  // Inattività: dopo il tempo scelto in Admin il totem torna alla schermata iniziale.
  const busy = language !== "IT" || !!dineOption || cart.length > 0 || !!custom || activeCat !== null || !!member || askMember
  useEffect(() => {
    if (!busy || !idle || idle <= 0) return
    let timer = setTimeout(go, idle * 1000)
    function go() { setCart([]); setCustom(null); setActiveCat(null); setLastCat(null); setFoodFilter(null); setShowCart(false); setShowSuggest(false); setSuggestSeen(false); leaveMember(); setAskMember(false); setCompose(null); resetCustomer(); window.scrollTo({ top: 0 }) }
    const bump = () => { clearTimeout(timer); timer = setTimeout(go, idle * 1000) }
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true, capture: true }))
    return () => { clearTimeout(timer); evs.forEach((e) => window.removeEventListener(e, bump, { capture: true })) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, idle])
  const [party, setParty] = useState(false)
  // Prove da PC: trascina in verticale col mouse la colonna categorie a sinistra.
  const sidebarRef = useRef<HTMLDivElement>(null)
  const sidebarDrag = useRef<{ y: number; top: number; moved: boolean } | null>(null)
  const onSidebarDown = (e: { pointerType: string; clientY: number }) => { if (e.pointerType !== "mouse" || !sidebarRef.current) return; sidebarDrag.current = { y: e.clientY, top: sidebarRef.current.scrollTop, moved: false } }
  const onSidebarMove = (e: { pointerType: string; clientY: number }) => { const d = sidebarDrag.current; const el = sidebarRef.current; if (!d || !el) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 6) d.moved = true; if (d.moved) el.scrollTop = d.top - dy }
  const onSidebarUp = () => { setTimeout(() => { sidebarDrag.current = null }, 0) }
  const [sidebarScroll, setSidebarScroll] = useState({ top: 0, height: 1, client: 1 })
  const updateSidebarScroll = () => {
    const el = sidebarRef.current
    if (el) setSidebarScroll({ top: el.scrollTop, height: el.scrollHeight, client: el.clientHeight })
  }
  useEffect(() => {
    if (!dineOption) { if (sidebarRef.current) sidebarRef.current.scrollTop = 0; setSidebarScroll({ top: 0, height: 1, client: 1 }) }
    const raf = requestAnimationFrame(() => requestAnimationFrame(updateSidebarScroll))
    const timer = setTimeout(updateSidebarScroll, 350)
    window.addEventListener("resize", updateSidebarScroll)
    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer)
      window.removeEventListener("resize", updateSidebarScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length, bannerSettings, cartLift, catLayout.sidebarMode, catLayout.sidebarSize, dineOption, activeCat])
  const sidebarMax = Math.max(0, sidebarScroll.height - sidebarScroll.client)
  const sidebarCanUp = sidebarScroll.top > 8
  const sidebarCanDown = sidebarScroll.top < sidebarMax - 8
  const sidebarThumb = Math.max(12, Math.min(100, (sidebarScroll.client / sidebarScroll.height) * 100))
  const sidebarThumbTop = sidebarMax > 0 ? (sidebarScroll.top / sidebarMax) * (100 - sidebarThumb) : 0
  const scrollSidebar = (direction: 1 | -1) => {
    const el = sidebarRef.current
    if (el) el.scrollBy({ top: direction * el.clientHeight * 0.75, behavior: "smooth" })
  }
  const lt = loyaltyCopy(language)
  const disc = loyalty && member ? discountFor(loyalty, member, total) : { pct: 0, reason: null, amount: 0, step: false }
  const toPay = Math.round((total - disc.amount) * 100) / 100
  const favs = member ? member.favourites.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p) : []
  const addFav = (p: Product) => {
    if (p.choice_groups.length || p.extras.length || removableOf(p).length || isCombo(p)) { setActiveCat(groupIdForCategory(p.category_id)); setCustom(p); setShowCart(false) }
    else setCart((c) => [...c, { id: crypto.randomUUID(), productId: p.id, name: p.name, price: p.price, qty: 1 }])
  }
  // Regali di compleanno: aggiunti gratis al carrello, il nome per la cucina resta in italiano.
  const addGifts = (m: NonNullable<Member>) => {
    const gifts = m.gifts.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p)
    if (gifts.length) setCart((c) => [...c.filter((i) => !i.gift), ...gifts.map((p) => ({ id: crypto.randomUUID(), productId: p.id, name: `🎁 OMAGGIO ${p.name}`, price: 0, qty: 1, gift: true }))])
  }
  const memberBar = loyalty?.on ? (member ? (
    <div className="mb-6 rounded-3xl border-4 border-success bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-4xl text-success">{member.firstOrder ? lt.welcome : lt.hi} {member.firstName}! {member.birthday && loyalty.birthday_pct > 0 ? "🎂" : "🎉"}</p>
        <Button variant="ghost" onClick={() => { leaveMember(); setCart((c) => c.filter((i) => !i.gift)) }} className="tap rounded-full bg-secondary px-5 py-2 text-xl">✕ {lt.out}</Button>
      </div>
      {disc.amount > 0 && <p className="mt-2 text-2xl text-accent">{disc.reason === "birthday" ? lt.birthday : `${lt.discount} ${disc.reason === "welcome" ? lt.welcomeD : lt.member}`} {disc.step ? `-${euro(disc.amount)} (${euro(loyalty.step_off)} / ${euro(loyalty.step_every)})` : `-${disc.pct}%`}</p>}
      {member.gifts.length > 0 && <p className="mt-2 text-2xl text-accent">{lt.gift}: {member.gifts.map((id) => products.find((p) => p.id === id)?.name).filter(Boolean).join(", ")}</p>}
      {member.lastOrder.length > 0 && <div className="mt-4 rounded-2xl bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-display text-3xl">🧾 {CX[language].last}</p>
          <Button variant="ghost" onClick={() => setCart((c) => [...c, ...member.lastOrder.filter((i) => !i.productId || products.some((p) => p.id === i.productId)).map((i) => ({ ...i, id: crypto.randomUUID() }))])} className="tap h-auto rounded-full bg-accent px-6 py-3 font-display text-3xl text-accent-foreground">🔁 {CX[language].again}</Button></div>
        <div className="mt-3 grid gap-3">{member.lastOrder.map((i, k) => <CartDetails key={k} item={i} products={products} categories={categories} />)}</div>
      </div>}
      {favs.length > 0 && <div className="mt-4"><p className="font-display text-3xl">{lt.favs}</p>
        <div className="mt-2 flex flex-wrap gap-3">{favs.map((p) => <Button key={p.id} variant="ghost" onClick={() => addFav(p)} className="tap h-auto rounded-full bg-accent px-6 py-3 font-display text-3xl text-accent-foreground">+ {p.name} · {euro(p.price)}</Button>)}</div></div>}
    </div>
  ) : (
    <Button variant="ghost" onClick={() => setAskMember(true)} className="tap mb-6 h-auto w-full whitespace-normal rounded-3xl border-4 border-dashed border-accent bg-card py-5 font-display text-4xl text-accent hover:bg-secondary! hover:text-accent!">{lt.ask}</Button>
  )) : null
  // Schermata di benvenuto: accesso discreto sopra la descrizione del locale.
  const memberHome = loyalty?.on ? (member ? (
    <p className="flex flex-wrap items-center justify-center gap-3 rounded-full border-2 border-success px-5 py-2 font-display text-3xl text-success [@media(max-height:900px)]:text-xl">
      {member.firstOrder ? lt.welcome : lt.hi} {member.firstName}! {member.birthday && loyalty.birthday_pct > 0 ? "🎂" : "🎉"}
      <Button variant="ghost" onClick={() => { leaveMember(); setCart((c) => c.filter((i) => !i.gift)) }} className="tap h-auto rounded-full bg-secondary px-4 py-1 font-sans text-lg text-secondary-foreground">✕ {lt.out}</Button>
    </p>
  ) : (
    <Button variant="ghost" onClick={() => setAskMember(true)} className="tap h-auto max-w-full whitespace-normal rounded-full border border-border bg-transparent px-6 py-2 font-sans text-2xl font-medium text-muted-foreground hover:bg-secondary! hover:text-foreground! [@media(max-height:900px)]:px-4 [@media(max-height:900px)]:py-1 [@media(max-height:900px)]:text-base">{lt.ask}</Button>
  )) : null
  const memberDialog = askMember ? <LoyaltyDialog language={language} onClose={() => setAskMember(false)} onMember={(m) => { setMember(m); setAskMember(false); addGifts(m); if (m.greet) { setParty(true); setTimeout(() => setParty(false), 6000); if (loyalty?.birthday_song) playBirthdaySong() } }} /> : null
  const partyBanner = party && loyalty ? <div role="status" onClick={() => setParty(false)} className="fixed inset-0 z-[80] grid place-items-center bg-background/70 p-10"><p className="animate-pulse rounded-[3rem] border-8 border-accent bg-card px-12 py-16 text-center font-display text-8xl text-accent shadow-2xl">🎂 {loyalty.birthday_msg}{member ? ` ${member.firstName}!` : ""}</p></div> : null

  const createOrder = useMutation({
    mutationFn: async () => {
      setOrderError("")
      const payload = { ...orderPayload(dineOption, priced), total: toPay, discount: disc.amount }
      if (simulate) return null
      const order = await createKioskOrder({ data: { ...payload, memberId: member?.id ?? null, ...gateFlags() } })
      return order
    },
    onSuccess: (order) => {
      if (!order) { setCart([]); setSuggestSeen(false); setShowCart(false); leaveMember(); setDemoDone(true); return }
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      try { localStorage.setItem("last_order_id", order.id) } catch { /* Navigation also carries the order ID. */ }
      setCart([])
      setSuggestSeen(false)
      setMember(null)
      void navigate({ to: "/ordine-confermato/$id", params: { id: order.id } })
    },
    onError: () => setOrderError(t.error),
  })

  if (isLoading) return <div className="grid min-h-screen place-items-center font-display text-6xl text-muted-foreground">{t.loading}</div>

  if (demoDone) return (
    <main className="grid min-h-dvh place-items-center p-10 text-center">
      <div><p className="font-display text-7xl text-accent">Versione dimostrativa</p>
      <p className="mt-6 text-3xl">Ordine di prova completato senza invio alla cassa.</p>
      <Button onClick={() => { setDemoDone(false); setDineOption(null) }} className="tap mt-10 h-24 rounded-2xl px-12 font-display text-4xl">OK</Button></div>
    </main>
  )

  if (!dineOption) return (
    <main className="flex min-h-dvh flex-col px-6 pb-6 pt-28">
      <div className="-mx-6 mb-4"><HomeBanner /></div>
      {memberDialog}
      {partyBanner}
      <div className="flex-1" />
      
      <div className="mx-auto w-full max-w-[62rem] text-center">
        <div className="relative">
          <CompanyIdentity above={memberHome} />
          <KioskButton />
        </div>
        <CustomerTopSlot center><ThemeGreeting className="max-w-full text-balance px-3! py-1! text-3xl! leading-tight sm:px-6! sm:text-4xl!" /></CustomerTopSlot>
        <h1 className="font-display text-8xl leading-none [@media(max-height:900px)]:text-6xl">{t.where}</h1>
        {custom ? (
          <p className="mt-5 flex flex-wrap items-center justify-center gap-4 font-display text-5xl text-accent [@media(max-height:900px)]:mt-2 [@media(max-height:900px)]:text-3xl">
            ⭐ {t.chosen} {custom.name}
            <Button variant="ghost" aria-label={t.close} onClick={() => setCustom(null)} className="tap rounded-full bg-secondary px-5 py-1 font-display text-3xl text-secondary-foreground [@media(max-height:900px)]:text-xl">✕</Button>
          </p>
        ) : null}
        <div className="mt-10 grid grid-cols-2 gap-6 [@media(max-height:900px)]:mt-4 [@media(max-height:900px)]:gap-3">
          <Button variant="ghost" onClick={() => setDineOption("qui")} className={`whitespace-normal tap flex h-28 items-center justify-center gap-4 rounded-3xl border-4 border-accent bg-card px-4 [@media(max-height:900px)]:h-16 [@media(max-height:900px)]:gap-2 ${custom ? "glow ring-4 ring-accent" : ""}`}>
            <span className="text-5xl [@media(max-height:900px)]:text-3xl"><HereIcon /></span><span className="font-display text-5xl [@media(max-height:900px)]:text-3xl">{t.here}</span>
          </Button>
          <Button variant="ghost" onClick={() => setDineOption("asporto")} className={`whitespace-normal tap flex h-28 items-center justify-center gap-4 rounded-3xl border-4 border-primary bg-card px-4 hover:bg-primary hover:text-primary-foreground focus-visible:ring-primary [@media(max-height:900px)]:h-16 [@media(max-height:900px)]:gap-2 ${custom ? "glow ring-4 ring-primary" : ""}`}>
            <span className="text-5xl [@media(max-height:900px)]:text-3xl"><TakeawayIcon /></span><span className="font-display text-5xl [@media(max-height:900px)]:text-3xl">{t.takeaway}</span>
          </Button>
        </div>
        {featured.length > 0 && (
          <section className="mt-10 text-left [@media(max-height:900px)]:mt-4">
            <h2 className="mb-5 text-center font-display text-5xl text-accent [@media(max-height:900px)]:mb-2 [@media(max-height:900px)]:text-3xl">⭐ {t.recommended}</h2>
            <div className="grid grid-cols-3 gap-5 [@media(max-height:900px)]:gap-2">
              {featured.map((p) => (
                <Button variant="ghost" key={p.id} onClick={() => { setActiveCat(groupIdForCategory(p.category_id)); setCustom(p); window.scrollTo({ top: 0, behavior: "smooth" }) }} className="whitespace-normal tap relative flex h-auto flex-col overflow-hidden rounded-3xl border-4 border-accent bg-card p-0 text-left hover:bg-secondary! hover:text-foreground!">
                  <Badge p={p} />
                  {p.image ? <img src={p.image} alt={p.name} className="aspect-square w-full object-cover [@media(max-height:900px)]:aspect-[4/3]" /> : <div className="grid aspect-square w-full place-items-center bg-muted text-7xl [@media(max-height:900px)]:aspect-[4/3] [@media(max-height:900px)]:text-4xl"><HereIcon /></div>}
                  <div className="p-3 [@media(max-height:900px)]:p-2">
                    <h3 className="line-clamp-2 font-display text-3xl leading-tight [@media(max-height:900px)]:text-xl">{p.name}</h3>
                    <span className="mt-2 inline-block rounded-full bg-primary px-4 py-1 font-display text-2xl text-primary-foreground [@media(max-height:900px)]:px-2 [@media(max-height:900px)]:text-lg">{euro(p.price)}</span>
                  </div>
                </Button>
              ))}
            </div>
          </section>
        )}
      </div>
      <div className="flex-1" />
    </main>
  )

  if (showSuggest) return (
    <main className="min-h-screen p-8 pt-24">
      <h1 className="mb-8 font-display text-7xl">💡 {t.suggestTitle}</h1>
      {maxSuggestions > 0 && <p className="mb-6 text-3xl" role="status">{suggestionCountCopy[language].replace('{n}', String(selectedSuggestions)).replace('{max}', String(maxSuggestions))}</p>}
      <div className="grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4">
        {suggestions.map((p) => {
          const offer = suggestPrice(p.price, p.suggest, spent)
          const missing = p.suggest.price !== null && spent < p.suggest.min ? p.suggest.min - spent : 0
          const label = (s: string) => s.replace("{x}", euro(missing)).replace("{y}", euro(p.suggest.price ?? 0))
          return (
            <Button variant="ghost" key={p.id} onClick={() => {
              if (!suggestionsFit(cart, maxSuggestions, 1)) return
              if (p.choice_groups.length || p.extras.length || removableOf(p).length) { setOfferPick(true); setCustom(p); setShowSuggest(false); setShowCart(false) }
              else setCart((c) => suggestionsFit(c, maxSuggestions, 1) ? [...c, { id: crypto.randomUUID(), productId: p.id, name: p.name, price: p.price, qty: 1, offer: true }] : c)
            }} className="whitespace-normal tap relative flex h-auto flex-col items-stretch justify-start overflow-hidden rounded-2xl border-4 border-accent bg-card p-0 text-left hover:bg-secondary! hover:text-foreground!">
              {p.image ? <img src={p.image} alt={p.name} className="aspect-3/2 w-full object-cover" /> : <div className="grid aspect-3/2 w-full place-items-center bg-muted text-5xl"><HereIcon /></div>}
              <div className="w-full min-w-0 p-2 md:p-3">
                <h3 className="font-display text-2xl leading-tight text-balance wrap-break-word md:text-3xl">{p.name}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {offer < p.price && <s className="font-display text-xl text-muted-foreground md:text-2xl">{euro(p.price)}</s>}
                  <span className="rounded-full bg-primary px-3 py-0.5 font-display text-xl text-primary-foreground md:text-2xl">{offer === 0 ? t.free : euro(offer)}</span>
                </div>
                {missing > 0 && <p className="mt-1 text-base leading-tight text-accent md:text-lg">{label(p.suggest.price === 0 ? t.spendMoreFree : t.spendMore)}</p>}
                <p className="mt-1 font-display text-xl text-success md:text-2xl">+ {t.add}</p>
              </div>
            </Button>
          )
        })}
      </div>
      {suggestions.length === 0 && <p className="text-3xl text-muted-foreground">✓</p>}
      <Button onClick={() => { setShowSuggest(false); setShowCart(true) }} className="whitespace-normal tap mt-10 h-24 w-full rounded-3xl font-display text-5xl">{t.noThanks} · {euro(total)}</Button>
    </main>
  )

  if (showCart) return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background">
      <div className="shrink-0 px-8 pt-20 pb-4">
        <header className="mb-4 flex items-center justify-between pt-8">
          <span className="rounded-full bg-muted px-6 py-2 font-display text-4xl uppercase">{dineOption === "qui" ? <><HereIcon /> {t.here}</> : <><TakeawayIcon /> {t.takeaway}</>}</span>
          <Button variant="ghost" onClick={() => setShowCart(false)} className="whitespace-normal tap rounded-2xl bg-secondary px-8 py-4 font-display text-4xl">✕ {t.close}</Button>
        </header>
        {memberDialog}
        {partyBanner}
        <h1 className="font-display text-6xl sm:text-8xl">{t.yourOrder}</h1>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 py-4">
        {memberBar}
        <div className="grid gap-4 pb-4">
          {priced.map((i) => {
            const prod = i.productId ? products.find((x) => x.id === i.productId) : undefined
            const setQty = (q: number) => setCart((c) => {
              const current = c.find(x => x.id === i.id)
              if (current?.offer && q > current.qty && !suggestionsFit(c, maxSuggestions, q - current.qty)) return c
              return q < 1 ? c.filter((x) => x.id !== i.id) : c.map((x) => x.id === i.id ? { ...x, qty: q } : x)
            })
            return (
            <div key={i.id} className="flex flex-wrap items-start justify-between gap-6 rounded-3xl bg-card p-6">
              <div className="min-w-0 flex-1"><CartDetails item={i} products={products} categories={categories} /></div>
              <div className="flex flex-col items-end gap-4">
                <p className="font-display text-5xl text-accent">{(i.offer || i.gift) && i.price === 0 ? t.free : euro(i.price * i.qty)}</p>
                {!i.gift && <div className="flex items-center gap-3">
                  <Button variant="ghost" aria-label="-" onClick={() => setQty(i.qty - 1)} className="tap h-16 w-16 rounded-full bg-secondary font-display text-4xl">−</Button>
                  <span className="w-12 text-center font-display text-5xl">{i.qty}</span>
                  <Button variant="ghost" aria-label="+" disabled={Boolean(i.offer) && !suggestionsFit(cart, maxSuggestions, 1)} onClick={() => setQty(i.qty + 1)} className="tap h-16 w-16 rounded-full bg-accent font-display text-4xl text-accent-foreground">+</Button>
                </div>}
                <div className="flex items-center gap-3">
                  {i.edit && prod && <Button variant="ghost" onClick={() => { setEditing(i.id); setStartDish(i.edit!.dishId); setCustom(prod); setActiveCat(prod.category_id); setShowCart(false) }} className="tap h-16 rounded-full bg-secondary px-6 font-display text-3xl">✏️ {CX[language].edit}</Button>}
                  <Button variant="ghost" aria-label={t.close} onClick={() => setCart((c) => c.filter((x) => x.id!== i.id))} className="whitespace-normal tap h-16 w-16 rounded-full bg-destructive font-display text-4xl text-destructive-foreground">✕</Button>
                </div>
              </div>
            </div>
          )})}
        </div>
      </div>
      <div style={{ paddingBottom: `${Math.max(5.5, cartLift + 1.5)}rem` }} className="shrink-0 border-t-4 border-border bg-background px-8 pt-5">
        {disc.amount > 0 && <div className="mb-3 flex items-baseline justify-between text-success">
          <p className="font-display text-4xl">🎁 {lt.discount}{disc.step ? "" : ` -${disc.pct}%`}</p>
          <p className="font-display text-5xl">-{euro(disc.amount)}</p>
        </div>}
        <div className="flex items-baseline justify-between">
          <p className="font-display text-5xl text-muted-foreground sm:text-6xl">{t.total}</p>
          <p className="font-display text-7xl text-accent sm:text-9xl">{euro(toPay)}</p>
        </div>
        {orderError && <p role="alert" className="mt-3 text-2xl text-destructive">{orderError}</p>}
        <div className="mt-5">
          <Button disabled={createOrder.isPending || !dineOption || cart.length === 0} onClick={() => createOrder.mutate()} className="whitespace-normal tap h-auto min-h-28 w-full rounded-2xl bg-accent px-6 py-4 font-display text-5xl leading-tight text-accent-foreground">{createOrder.isPending ? t.sending : t.payAtTill}</Button>
        </div>
      </div>
    </main>
  )

  const OFFERS = "__offers"
  const offerMenus = products.filter((p) => isCombo(p) && !p.sold_out).sort((a, b) => Number(b.combo_offer) - Number(a.combo_offer))
  const foodFilters = filtersOn(bannerSettings) ? cleanFilters(bannerSettings?.["food_filters"]).filter((f) => f.on) : []
  const ffOn = foodFilters.find((f) => f.id === foodFilter)
  // Filtri sulla prima striscia: «__ff:id» raccoglie i piatti adatti da tutte le categorie.
  const FF = "__ff:"
  const sidebarMode = catLayout.sidebar
  const viewCat = activeCat
  const cat = categories.find((c) => c.id === viewCat)
  const activeGroup = viewCat?.startsWith(TOTEM_GROUP_PREFIX) ? totemGroups[Number(viewCat.slice(TOTEM_GROUP_PREFIX.length))] : undefined
  const groupCats = activeGroup ? totemGroupCategories(categories, activeGroup) : []
  const isGroup = !!activeGroup && groupCats.length >= 2
  const ffCat = viewCat?.startsWith(FF) ? foodFilters.find((f) => FF + f.id === viewCat) : undefined
  const inCat = viewCat === OFFERS ? offerMenus : ffCat ? products.filter((p) => !isCombo(p) && dishMatches(p, ffCat)) : viewCat ? products.filter((p) => p.category_id === viewCat) : sidebarMode && ffOn ? products.filter((p) => !isCombo(p)) : []
  const shown = ffOn ? inCat.filter((p) => dishMatches(p, ffOn)) : inCat
  const isOffers = viewCat === OFFERS
  const dl = isGroup
    ? totemGroupDishLayout(bannerSettings, categories, activeGroup)
    : dishLayoutFor(bannerSettings, viewCat ?? "")
  const dt = DISH_TILE[dl.size]!
  const currentCatTitle = isGroup ? activeGroup!.label : isOffers ? translatedFor(data?.offersTitle ?? "Menu in offerta", data?.offersTitleTr, language) : ffCat ? `${ffCat.emoji} ${ffCat.label}` : cat ? translatedFor(cat.name, cat.name_tr, language) : sidebarMode && ffOn ? `${ffOn.emoji} ${ffOn.label}` : ""
  const sidebarGridClass = dt.cols === 1 ? "grid grid-cols-1 gap-4 sm:gap-5" : dt.cols === 2 ? "grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5" : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5"
  const dishGridClass = dl.scroll ? "flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [&>*]:shrink-0 [&>*]:snap-start" : sidebarMode ? sidebarGridClass : "grid gap-6"
  const dishGridStyle = dl.scroll || sidebarMode ? undefined : { gridTemplateColumns: "repeat(" + dt.cols + ", minmax(0, 1fr))" }
  const composeCard = (cat: Category) => customIngredients(cat.custom_kind, lib, cat.custom_excluded).length > 0 ? (
          <Button variant="ghost" onClick={() => setCompose(cat)} style={dl.scroll ? { width: `${dt.w}rem` } : undefined} className="whitespace-normal tap h-auto flex min-h-64 flex-col justify-start rounded-3xl border-4 border-dashed border-accent bg-card p-5 text-left hover:bg-secondary! hover:text-foreground!">
            <div style={{ width: dishPhotoFrameWidth(dt.img) }} className="grid aspect-square shrink-0 place-items-center rounded-2xl bg-muted text-7xl">✨</div>
            <h3 style={{ fontSize: `${dt.title}rem`, letterSpacing: "-0.03em" }} className="mb-3 mt-4 w-full break-words text-left font-display leading-tight">{customTitleFor(cat, language)}</h3>
            <span style={{ fontSize: `${dt.price}rem` }} className="mt-auto inline-block w-fit rounded-full bg-primary px-5 py-2 font-display text-primary-foreground">{euro(cat.custom_price)}</span>
          </Button>
  ) : null
  const dishCard = (p: Product) => (
          <Button variant="ghost" key={p.id} onClick={(e) => { const d = (e.target as HTMLElement).closest("[data-dish]")?.getAttribute("data-dish"); setStartDish(isOffers && d ? d : null); setCustom(p) }} style={dl.scroll ? { width: `${dt.w}rem` } : undefined} className={`whitespace-normal tap relative h-auto flex flex-col justify-between rounded-3xl bg-card text-left text-foreground hover:bg-secondary! hover:text-foreground ${isOffers ? "p-4" : "min-h-64 p-5"}`}>
            <Badge p={p} pos={isOffers ? "right-2 -top-2 scale-75 origin-top-right" : "right-3 top-3"} />
            {isOffers ? <h3 className="w-full shrink-0 font-display text-4xl leading-tight sm:text-5xl">{p.combo_offer ? "★ " : ""}<OffersIcon /> {menuName(p.name, p.combo_name)}</h3> : null}
            {(!isOffers || p.image) && (
              <div className={isOffers ? "mt-2 w-full shrink-0 overflow-hidden rounded-2xl bg-muted" : "grid w-full flex-1 place-items-center"}>
                <div style={{ width: isOffers ? "100%" : dishPhotoFrameWidth(dt.img) }} className={isOffers ? "" : "aspect-square overflow-hidden rounded-2xl bg-muted"}>
                  {p.image ? <img src={p.image} alt={p.name} style={{ height: isOffers ? "8rem" : "100%" }} className={isOffers ? "w-full object-cover" : "h-full w-full object-cover"} /> : <div className="h-full w-full bg-muted" />}
                </div>
              </div>
          )}        
            <div className={isOffers ? "mt-2 w-full flex-1" : "mt-4"}>
              {!isOffers && <h3 style={{ fontSize: `${dt.title}rem`, letterSpacing: "-0.03em" }} className="font-display leading-tight">{p.name}</h3>}
              {isOffers && [p, ...p.combo_alts.map((id) => products.find((x) => x.id === id)).filter((x): x is Product => !!x && !x.sold_out)].map((d) => (
                <div key={d.id} data-dish={d.id} className="mt-1">
                  <p className="font-display text-2xl leading-tight text-accent sm:text-3xl">🍔 {d.name}</p>
                  {descriptionFor(d, language) && <p style={{ fontSize: `${dt.desc}rem`, letterSpacing: "-0.03em", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: dt.lines, overflow: "hidden" }} className="mt-1 leading-snug text-muted-foreground">{descriptionFor(d, language)}</p>}
                </div>
              ))}
              {!isOffers && descriptionFor(p, language) && <p style={{ fontSize: `${dt.desc}rem`, letterSpacing: "-0.03em", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: dt.lines, lineHeight: 1.35, minHeight: `${dt.lines * 1.35}em`, overflow: "hidden", overflowWrap: "anywhere" }} className="mt-1.5 leading-snug text-muted-foreground">{descriptionFor(p, language)}</p>}
            </div>
            <span style={{ fontSize: `${dt.price}rem` }} className={`${isOffers ? "mt-2.5" : "mt-3"} inline-block w-fit rounded-full bg-primary px-5 py-2 font-display text-primary-foreground`}>{euro(isOffers ? p.combo_price ?? p.price : p.price)}</span>
          </Button>
  )
  // Gruppo: una sezione per categoria originale, nell'ordine delle categorie, mai mescolate.
  // I filtri cibo filtrano dentro le sezioni; le sezioni vuote si nascondono.
  const groupSections = isGroup
    ? groupCats
        .map((c) => ({
          cat: c,
          items: products.filter((p) => p.category_id === c.id && (!ffOn || dishMatches(p, ffOn))),
          compose: !ffOn && customIngredients(c.custom_kind, lib, c.custom_excluded).length > 0,
        }))
        .filter((s) => s.items.length > 0 || s.compose)
    : []
  const dishesContent = isGroup ? (
    <>
      {ffOn && groupSections.length === 0 && <p className="mb-6 text-3xl text-muted-foreground">{ffOn.emoji} {ffOn.label}: —</p>}
      {groupSections.map(({ cat: c, items, compose }) => (
        <section key={c.id} className="mb-10">
          <h2 className="mb-4 font-display text-5xl text-accent uppercase">{translatedFor(c.name, c.name_tr, language)}</h2>
          <div className={dishGridClass} style={dishGridStyle}>{compose && composeCard(c)}{items.map(dishCard)}</div>
        </section>
      ))}
      {groupSections.length === 0 && !ffOn && <p className="text-3xl text-muted-foreground">{t.empty}</p>}
    </>
  ) : (
    <>
      {ffOn && shown.length === 0 && <p className="mb-6 text-3xl text-muted-foreground">{ffOn.emoji} {ffOn.label}: —</p>}
      <div className={dishGridClass} style={dishGridStyle}>
        {cat && composeCard(cat)}
        {shown.map(dishCard)}
        {shown.length === 0 && !(cat && customIngredients(cat.custom_kind, lib, cat.custom_excluded).length) && <p className="col-span-full text-3xl text-muted-foreground">{t.empty}</p>}
      </div>
    </>
  )

  return (
    <main className={`min-h-screen ${sidebarMode ? "px-4 py-6 sm:px-6" : "p-8"}`} style={{ paddingBottom: `${12 + cartLift}rem` }}>
      
      <div className={sidebarMode ? "sticky top-0 z-30 -mx-4 -mt-6 mb-4 border-b border-border/40 bg-background px-4 pt-6 pb-3 sm:-mx-6 sm:px-6" : activeCat !== null ? "sticky top-0 z-30 -mx-8 -mt-8 mb-6 bg-background px-8 pt-8 pb-2" : ""}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 pt-20">
        {sidebarMode ? <h1 className="font-display text-4xl leading-none text-accent sm:text-5xl">{currentCatTitle.toUpperCase()}</h1> : <span />}
        <CustomerTopSlot><Button variant="ghost" onClick={() => { setActiveCat(null); setFoodFilter(null); resetCustomer() }} className="tap h-auto rounded-2xl border-2 border-border bg-secondary px-3 py-1 font-display text-xl uppercase sm:px-6 sm:text-3xl">{dineOption === "qui" ? <><HereIcon /> {t.here}</> : <><TakeawayIcon /> {t.takeaway}</>} ▼</Button></CustomerTopSlot>
      </header>
      {!sidebarMode && activeCat !== null && <>
          <Button variant="ghost" onClick={() => setActiveCat(null)} className="whitespace-normal tap mb-4 rounded-full bg-accent px-8 py-4 font-display text-4xl text-accent-foreground">← {t.back} · {isOffers ? translatedFor(data?.offersTitle ?? "", data?.offersTitleTr, language) : ffCat ? `${ffCat.emoji} ${ffCat.label}` : cat && translatedFor(cat.name, cat.name_tr, language)}</Button>
          {foodFilters.length > 0 && !ffCat && (
            <div dir="ltr" className="mb-2 flex gap-3 overflow-x-auto pb-2">
              {foodFilters.map((f) => (
                <Button variant="ghost" key={f.id} aria-pressed={foodFilter === f.id} onClick={() => setFoodFilter(foodFilter === f.id ? null : f.id)} className={`tap h-auto shrink-0 rounded-full px-6 py-3 font-display text-3xl focus-visible:ring-0 ${foodFilter === f.id ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground"}`}>{f.emoji} {f.label}{foodFilter === f.id ? " ✕" : ""}</Button>
              ))}
            </div>
          )}
      </>}
      {sidebarMode && foodFilters.length > 0 && (
        <div dir="ltr" className="flex gap-2 overflow-x-auto pb-1">
          {foodFilters.map((f) => (
            <Button variant="ghost" key={f.id} aria-pressed={foodFilter === f.id} onClick={() => setFoodFilter(foodFilter === f.id ? null : f.id)} className={`tap h-auto shrink-0 rounded-full px-5 py-2 font-display text-2xl focus-visible:ring-0 ${foodFilter === f.id ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground"}`}>{f.emoji} {f.label}{foodFilter === f.id ? " ✕" : ""}</Button>
          ))}
        </div>
      )}
      </div>
      {memberDialog}
      {partyBanner}
      {(sidebarMode || activeCat === null) && member && memberBar}

      {sidebarMode ? (
        <div className="flex items-start gap-4 sm:gap-6">
          <aside aria-label="Categorie" onDragStart={(e) => e.preventDefault()} className={`sticky ${foodFilters.length > 0 ? "top-56" : "top-44"} -ml-4 ${sb.aside} flex shrink-0 select-none flex-col overflow-hidden border-r-2 border-border bg-secondary pl-2 pr-3 sm:-ml-6 sm:pl-3`} style={{ height: `calc(100dvh - ${(foodFilters.length > 0 ? 32 : 29) + cartLift}rem)` }}>
            {offerMenus.length > 0 && (
              <div className="shrink-0 border-b border-border/60 p-1 pb-2.5">
                <Button variant="ghost" aria-pressed={viewCat === OFFERS} onClick={() => { setActiveCat(OFFERS); window.scrollTo({ top: 0, behavior: "smooth" }) }} className={`tap flex h-auto w-full flex-col items-center whitespace-normal rounded-2xl border-2 text-center ${sb.btn} ${viewCat === OFFERS ? "border-accent bg-secondary ring-2 ring-accent/60 hover:bg-secondary! hover:text-accent!" : "border-border/60 bg-background/70 hover:border-accent/70 hover:bg-background! hover:text-foreground!"}`}>
                  <div className={`grid w-full place-items-center rounded-xl bg-muted/70 ${sb.icon}`}><OffersIcon /></div>
                  <span className={`line-clamp-2 w-full font-display leading-tight uppercase ${sb.label} ${viewCat === OFFERS ? "glow text-accent" : "text-foreground"}`}>{translatedFor(data?.offersTitle ?? "Menu in offerta", data?.offersTitleTr, language)}</span>
                </Button>
              </div>
            )}
            <div className="relative flex min-h-0 flex-1 flex-col">
          <div ref={sidebarRef} onScroll={updateSidebarScroll} onPointerDown={onSidebarDown} onPointerMove={onSidebarMove} onPointerUp={onSidebarUp} onPointerLeave={onSidebarUp} onClickCapture={(e) => { if (sidebarDrag.current?.moved) { e.stopPropagation(); e.preventDefault() } }} className="min-h-0 flex-1 overflow-y-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex flex-col gap-3 p-1 pt-2.5">
                {displayCategories.map((c: Category) => {
                  const on = viewCat === c.id
                  return (
                    <Button variant="ghost" key={c.id} aria-pressed={on} onClick={() => { setActiveCat(c.id); window.scrollTo({ top: 0, behavior: "smooth" }) }} className={`tap flex h-auto w-full flex-col items-center whitespace-normal rounded-2xl border-2 text-center ${sb.btn} ${on ? "border-accent bg-secondary ring-2 ring-accent/60 hover:bg-secondary! hover:text-accent!" : "border-border/60 bg-background/70 hover:border-accent/70 hover:bg-background! hover:text-foreground!"}`}>
                      {c.image
                        ? <img src={c.image} alt="" draggable={false} className={`w-full rounded-xl object-cover ${sb.img}`} />
                        : <div className={`grid w-full place-items-center rounded-xl bg-muted/70 ${sb.icon}`}>{categoryIcon(c.name)}</div>}
                      <span className={`line-clamp-2 w-full font-display leading-tight uppercase ${sb.label} ${on ? "glow text-accent" : "text-foreground"}`}>{translatedFor(c.name, c.name_tr, language)}</span>
                    </Button>
                  )
                })}
              </div>
            </div>
          {sidebarMax > 8 && (
              <div aria-hidden="true" className="pointer-events-none absolute bottom-14 right-0 top-2 z-10 w-1.5 rounded-full bg-border/50">
                <div className="absolute left-0 w-full rounded-full bg-accent" style={{ height: sidebarThumb + "%", top: sidebarThumbTop + "%" }} />
              </div>
            )}
            {sidebarCanUp && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-secondary to-transparent" />}
            {sidebarCanDown && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-12 z-10 h-20 bg-gradient-to-t from-secondary via-secondary/85 to-transparent" />}
            {sidebarMax > 8 && (
              <div className="mx-auto mt-2 grid h-[2.5rem] max-h-[2.5rem] min-h-[2.5rem] w-[calc(100%-4px)] shrink-0 grid-cols-[1.75rem_minmax(0,1fr)_1.75rem] items-center overflow-hidden rounded-full bg-accent px-0 py-0 font-display text-accent-foreground shadow-2xl">
                <button type="button" disabled={!sidebarCanUp} onClick={() => scrollSidebar(-1)} aria-label={t.back} className="flex h-full w-full items-center justify-center rounded-full px-0 py-0 text-[1.5rem] leading-none disabled:opacity-35">▲</button>
                <span className="min-w-0 overflow-hidden px-[2px] text-center text-[0.8125rem] font-bold leading-[1.05] [overflow-wrap:anywhere]">{t.moreCats.split(" ")[0]}</span>
                <button type="button" disabled={!sidebarCanDown} onClick={() => scrollSidebar(1)} aria-label={t.moreCats} className="flex h-full w-full items-center justify-center rounded-full px-0 py-0 text-[1.5rem] leading-none disabled:opacity-35">▼</button>
              </div>
            )}
          </div>
        </aside>
          <section className="relative min-w-0 flex-1">
            {viewCat === null && !ffOn ? (
              <div className="relative flex flex-col items-center justify-center px-6 text-center" style={{ height: `calc(100dvh - ${19 + cartLift}rem)`, overflowY: "clip" }}>
                {catLayout.fingerSpeed > 0 && (
                  <div aria-hidden="true" className="sidebar-finger-track select-none text-5xl sm:text-6xl rtl:scale-x-[-1]">
                    <div className="sidebar-finger" style={{ "--finger-duration": `${catLayout.fingerSpeed}s`, "--finger-scale": catLayout.fingerSize } as CSSProperties}>
                      <span>👈</span>
                    </div>
                  </div>
                )}
                <p className="font-display text-5xl leading-tight text-accent sm:text-6xl">{t.pickCatTitle}</p>
                <p className="mt-4 max-w-md text-2xl leading-snug text-muted-foreground sm:text-3xl">{t.pickCatHint}</p>
              </div>
            ) : dishesContent}
          </section>
        </div>
      ) : activeCat === null ? (
        <div className={`grid gap-6 ${tile.cols === 1 ? "grid-cols-1" : tile.cols === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3"}`}>
          {catLayout.strips && (offerMenus.length > 0 || foodFilters.length > 0 || displayCategories.some((c) => !c.strip)) && (
            <div className="col-span-full flex items-center gap-3">
              {offerMenus.length > 0 && <Button variant="ghost" onClick={() => setActiveCat(OFFERS)} style={{ height: `${TILE[catLayout.size]!.h * 0.65}rem` }} className="whitespace-normal tap relative w-[26%] shrink-0 overflow-hidden rounded-3xl border-2 border-transparent bg-secondary hover:border-accent/70 hover:bg-secondary! hover:text-accent!"><span style={{ fontSize: `${TILE[catLayout.size]!.text * 0.75}rem` }} className="glow font-display leading-none text-accent"><OffersIcon /> {translatedFor(data?.offersTitle ?? "Menu in offerta", data?.offersTitleTr, language).toUpperCase()}</span></Button>}
              <div className="min-w-0 flex-1"><CategoryStrip light size={catLayout.size} initial={lastCat} onPick={setActiveCat} cats={[...displayCategories.filter((c) => !c.strip), ...foodFilters.map((f) => ({ id: FF + f.id, name: `${f.emoji} ${f.label}`, name_tr: null, image: null } as unknown as Category))]} /></div>
            </div>
          )}
          {!catLayout.strips && offerMenus.length > 0 && (
            <Button variant="ghost" onClick={() => setActiveCat(OFFERS)} style={{ height: `${tile.h}rem` }} className="whitespace-normal tap relative overflow-hidden rounded-3xl border-2 border-transparent bg-secondary hover:border-accent/70 hover:bg-secondary! hover:text-accent!">
              <span style={{ fontSize: `${tile.text}rem` }} className="glow relative z-10 font-display leading-none text-accent"><OffersIcon /> {translatedFor(data?.offersTitle ?? "Menu in offerta", data?.offersTitleTr, language).toUpperCase()}</span>
            </Button>
          )}
          {displayCategories.filter(() => !catLayout.strips).map((c: Category) => (
            <Button variant="ghost" key={c.id} onClick={() => setActiveCat(c.id)} style={{ height: `${tile.h}rem` }} className="whitespace-normal tap relative overflow-hidden rounded-3xl border-4 border-accent bg-card hover:bg-secondary! hover:text-accent!">
              {c.image && <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
              <span style={{ fontSize: `${tile.text}rem` }} className="glow relative z-10 font-display leading-none text-accent">{translatedFor(c.name, c.name_tr, language).toUpperCase()}</span>
            </Button>
          ))}
          {catLayout.strips && [...new Set(displayCategories.map((c) => c.strip).filter(Boolean))].sort((a, b) => a - b).map((n) => (
            <CategoryStrip key={n} size={catLayout.size} cats={displayCategories.filter((c) => c.strip === n)} initial={lastCat} onPick={setActiveCat} />
          ))}
        </div>
      ) : (
        dishesContent
      )}

      {custom && (
        <Customize key={custom.id + (editing ?? "")} menuFirst={viewCat === OFFERS || !!startDish} initial={editing ? cart.find((x) => x.id === editing)?.edit : undefined} startDish={startDish} product={offerPick ? { ...custom, price: suggestPrice(custom.price, custom.suggest, spent) } : custom} all={products} lib={lib} onSwitch={(host, d) => { setStartDish(d); setCustom(host) }} onClose={() => { setCustom(null); if (editing) { setEditing(null); setShowCart(true) } if (offerPick) { setOfferPick(false); setShowSuggest(true) } }} onAdd={(extras, removed, base, asMenu, dish, edit) => {
          if (!dineOption) { setShowCart(false); return }
          const price = Math.round((base + extras.reduce((s, e) => s + e.price, 0)) * 100) / 100
          const prev = editing ? cart.find((x) => x.id === editing) : undefined
          const storedPrice = offerPick ? suggestedBasePrice(price, custom.price, suggestPrice(custom.price, custom.suggest, spent)) : price
          const row: CartItem = { id: prev?.id ?? crypto.randomUUID(), productId: custom.id, ...(asMenu && dish.id !== custom.id ? { dishId: dish.id } : {}), name: asMenu ? menuName(dish.name, custom.combo_name) : custom.name, price: storedPrice, qty: prev?.qty ?? 1, extras: extras.map((e) => e.name), removed, edit, ...(offerPick || prev?.offer ? { offer: true } : {}) }
          setCart((c) => prev ? c.map((x) => x.id === prev.id ? row : x) : row.offer && !suggestionsFit(c, maxSuggestions, row.qty) ? c : [...c, row])
          setCustom(null)
          if (prev) { setEditing(null); setShowCart(true) }
          if (offerPick) { setOfferPick(false); setShowSuggest(true) }
        }} />
      )}

      {compose && (
        <Compose category={compose} lib={lib} onClose={() => setCompose(null)} onAdd={(chosen) => {
          if (!dineOption) return
          const price = compose.custom_price + chosen.reduce((s, g) => s + g.price, 0)
          setCart((c) => [...c, { id: crypto.randomUUID(), categoryId: compose.id, name: customTitleFor(compose, "IT"), price: Math.round(price * 100) / 100, qty: 1, extras: chosen.map((g) => g.name) }])
          setCompose(null)
        }} />
      )}

      {cart.length > 0 && (
        <div style={{ bottom: `${cartLift}rem` }} className="fixed inset-x-6 z-40 flex items-center justify-between rounded-3xl border-4 border-accent bg-card p-6 shadow-2xl">
          <div>
            <p className="text-2xl text-muted-foreground">{cart.length} {t.products} · {dineOption === "qui" ? <><HereIcon /> {t.here}</> : <><TakeawayIcon /> {t.takeaway}</>}</p>
            <p className="font-display text-6xl text-accent">{euro(total)}</p>
          </div>
          <Button variant="ghost" onClick={openCart} className="whitespace-normal tap h-auto rounded-full bg-primary px-14 py-8 font-display text-6xl text-primary-foreground"><CartIcon /> {t.cart}</Button>
        </div>
      )}
    </main>
  )
}

const p2 = (p: Product) => Number(p.price) || 0
const chip = (on: boolean, danger = false, compact = false) => `tap rounded-full ${compact ? "h-auto min-h-10 max-w-full whitespace-normal px-3 py-2 text-[20px] leading-tight" : "px-6 py-3 text-2xl"} font-bold focus-visible:ring-0 ${on ? (danger ? "bg-destructive text-destructive-foreground hover:bg-destructive hover:text-destructive-foreground" : "bg-success text-success-foreground hover:bg-success hover:text-success-foreground") : "bg-muted text-foreground hover:bg-muted hover:text-foreground"}`

function Customize({ product, startDish, initial, menuFirst, all, lib, onSwitch, onClose, onAdd }: { product: Product; startDish?: string | null; initial?: CartEdit | undefined; menuFirst?: boolean; all: Product[]; lib: Ingredient[]; onSwitch: (host: Product, dish: string | null) => void; onClose: () => void; onAdd: (extras: { name: string; price: number }[], removed: string[], base: number, asMenu: boolean, dish: Product, edit: CartEdit) => void }) {
  const { language, orderType } = useCustomer()
  const t = copy[language]
  const [removed, setRemoved] = useState<string[]>(initial?.removed ?? [])
  const [extras, setExtras] = useState<string[]>(initial?.extras ?? [])
  const [dishId, setDishId] = useState(startDish ?? product.id)
  const { data: bannerS } = useQuery(bannerQueryOptions)
  const flags = infoFlags(bannerS)
  // Ogni piatto ha ingredienti toglibili: se non sono impostati a mano si ricavano dalla descrizione.
  const ingredients = removableOf(all.find((x) => x.id === dishId) ?? product).filter((g) => !ingredientOff(g, lib))
  const L = (n: string) => ingredientLabel(n, lib, language)
  const [picks, setPicks] = useState<Record<string, string[]>>(initial?.picks ?? {})
  const combo = product.combo_items.map((id) => all.find((x) => x.id === id)).filter((x): x is Product => !!x)
  const comboLines = combo.map((x) => ({ name: `🍱 ${x.name}`, price: 0 }))
  const hasCombo = isCombo(product)
  const hasMenuPrice = hasCombo && product.combo_price !== null
  const [asMenu, setAsMenu] = useState(initial?.asMenu ?? (menuFirst ?? true))
  const menuOn = hasCombo && (!hasMenuPrice || asMenu)
  const alts = menuOn ? [product, ...product.combo_alts.map((id) => all.find((x) => x.id === id)).filter((x): x is Product => !!x && !x.sold_out)] : []
  const dish = alts.find((x) => x.id === dishId) ?? product
  const pickDish = (id: string) => {
    // Cambiando piatto si azzerano solo le sue opzioni: contorno, bibita e le altre scelte del menu restano.
    const own = new Set((all.find((x) => x.id === dishId)?.choice_groups ?? []).map((g) => g.name))
    const keep = new Set((menuOn ? product.combo_groups : []).map((g) => g.name))
    setDishId(id); setRemoved([]); setExtras([])
    setPicks((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !own.has(k) && (keep.has(k) || [...keep].some((g) => k.startsWith(`${g} › `))))))
  }
  const offers = [...dish.extras, ...(menuOn ? product.combo_extras.filter((e) => !dish.extras.some((x) => x.name === e.name)) : [])].filter((e) => !ingredientOff(e.name, lib))
  const clean = (gs: typeof dish.choice_groups) => gs.map((g) => ({ ...g, options: g.options.filter((o) => !ingredientOff(o.name, lib) && !all.some((x) => x.name === o.name && x.sold_out)) })).filter((g) => g.options.length || g.min > 0)
  const dishGroups = clean(dish.choice_groups)
  const menuGroups = menuOn ? clean(product.combo_groups) : []
  // Opzioni del prodotto scelto in una scelta del menu (es. salse del contorno): subito sotto.
  const subGroups = (g: { name: string }) => (picks[g.name] ?? []).flatMap((o) => { const x = all.find((y) => y.name === o); return x ? clean(x.choice_groups).map((sg) => ({ ...sg, name: `${g.name} › ${sg.name}` })) : [] })
  const groups = [...dishGroups, ...menuGroups.flatMap((g) => [g, ...subGroups(g)])]
  const ok = groupsValid(groups, picks)
  const picked = groups.flatMap((g) => g.options.filter((o) => (picks[g.name] ?? []).includes(o.name)).map((o) => ({ name: `${g.name}: ${o.name}`, price: o.price })))
  const base = basePrice(p2(product), product.combo_price, hasMenuPrice && asMenu)
  const lines = menuOn ? comboLines : []
  const chosen = offers.filter((e) => extras.includes(e.name))
  const total = base + [...chosen, ...picked].reduce((s, e) => s + e.price, 0)
  // Menu a cassetti: si apre una portata alla volta, si passa alla successiva solo con «Conferma».
  const drawers = menuOn && menuGroups.length > 0
  const steps = 1 + menuGroups.length
  const [step, setStep] = useState(initial ? -1 : 0)
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (drawers) scrollRef.current?.scrollTo({ top: 0, behavior: "auto" }) }, [step, drawers])
  const dishSummary = [dish.name, ...dishGroups.flatMap((g) => (picks[g.name] ?? []).map(L)), ...removed.map((r) => `${t.without} ${L(r)}`), ...extras.map((e) => `+ ${L(e)}`)].join(" · ")
  const toggle = (g: { name: string; max: number }, o: string) => setPicks((cur) => {
    const list = cur[g.name] ?? []
    if (list.includes(o)) return { ...cur, [g.name]: list.filter((x) => x !== o) }
    if (g.max === 1) return { ...cur, [g.name]: [o] }
    return list.length >= g.max ? cur : { ...cur, [g.name]: [...list, o] }
  })
  const renderGroup = (g: (typeof groups)[number]) => {
    const n = (picks[g.name] ?? []).length
    return (
      <section key={g.name} className="mt-6">
        <h3 className="flex flex-wrap items-center gap-3 font-display text-3xl text-muted-foreground">
          {g.name.includes(" › ") ? g.name.split(" › ").map(L).join(" › ") : L(g.name)}
          {g.min > 0 && <span className={`rounded-full px-3 py-1 font-sans text-lg font-bold ${n >= g.min ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"}`}>{n >= g.min ? "✓" : "!"} {t.required}</span>}
          <span className="font-sans text-xl">{g.min === g.max ? `${g.min}` : g.min > 0 ? t.pickN.replace("{a}", String(g.min)).replace("{b}", String(g.max)) : t.upTo.replace("{n}", String(g.max))}</span>
        </h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {g.options.map((o) => {
            const on = (picks[g.name] ?? []).includes(o.name)
            return <Button variant="ghost" key={o.name} aria-pressed={on} onClick={() => toggle(g, o.name)} className={chip(on)}>{on ? "✓ " : ""}{L(o.name)}{o.price > 0 ? ` · ${euro(o.price)}` : ""}</Button>
          })}
        </div>
      </section>
    )
  }
  const mainBody: ReactNode = (
    <>
      {alts.length > 1 && (
        <section className="mt-3">
          <h3 className="font-display text-3xl text-muted-foreground">🍔 {({ IT: "Scegli il piatto", EN: "Choose your main", FR: "Choisissez le plat", ES: "Elige el plato", DE: "Wähle das Gericht", AR: "اختر الطبق" } as const)[language]}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {alts.map((x) => <Button variant="ghost" key={x.id} aria-pressed={dish.id === x.id} onClick={() => pickDish(x.id)} className={chip(dish.id === x.id)}>{dish.id === x.id ? "✓ " : ""}{x.name}</Button>)}
          </div>
        </section>
      )}
      <div className={alts.length > 1 ? "mt-3 rounded-3xl border-4 border-success bg-card p-3" : ""}>
        {alts.length > 1 && <p className="font-display text-4xl text-success">✓ {dish.name}</p>}
        {dishGroups.map(renderGroup)}
        {ingredients.length > 0 && (
          <section className="mt-3">
            <h3 className="font-display text-3xl text-muted-foreground">{t.remove}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {ingredients.map((ing) => {
                const on = removed.includes(ing)
                return <Button variant="ghost" key={ing} onClick={() => setRemoved((r) => (on? r.filter((x) => x!== ing) : [...r, ing]))} className={chip(on, true, true)}>{on? `${t.without} ` : ""}{flags.allergens && flags.underline && dishInfo([ing], lib).allergens.length > 0 ? <u className="underline-offset-4">{L(ing)}</u> : L(ing)}</Button>
              })}
            </div>
          </section>
        )}
        {offers.length > 0 && (
          <section className="mt-3">
            <h3 className="font-display text-3xl text-muted-foreground">Extra{dish.max_extras > 0 ? ` · ${t.maxExtras.replace("{n}", String(dish.max_extras))} (${chosen.length}/${dish.max_extras})` : ""}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {offers.map((e) => {
                const on = extras.includes(e.name)
                const full = !on && !canAddExtra(dish.max_extras, chosen.length)
                return <Button variant="ghost" key={e.name} disabled={full} onClick={() => setExtras((x) => (on? x.filter((n) => n!== e.name) : canAddExtra(dish.max_extras, x.length) ? [...x, e.name] : x))} className={chip(on, false, true)}>+ {L(e.name)} · {euro(e.price)}</Button>
              })}
            </div>
          </section>
        )}
      </div>
    </>
  )
  const drawerSteps = drawers ? [
    { title: `🍔 ${CX[language].main}`, summary: dishSummary, valid: groupsValid(dishGroups, picks), body: mainBody },
    ...menuGroups.map((g) => ({
      title: L(g.name),
      summary: [...(picks[g.name] ?? []), ...subGroups(g).flatMap((sg) => picks[sg.name] ?? [])].map(L).join(" · "),
      valid: groupsValid([g, ...subGroups(g)], picks),
      body: <>{renderGroup(g)}{subGroups(g).map((sg) => <div key={sg.name} className="ml-8 border-l-4 border-border pl-4">{renderGroup(sg)}</div>)}</>,
    })),
  ] : []
  const activeDrawer = step >= 0 ? drawerSteps[step] : undefined
  return (
    <div className={`fixed inset-0 z-[110] flex justify-center bg-background/90 ${menuOn ? "items-start pt-[1vh]" : "items-center py-[1vh]"}`} onClick={onClose}>
      <div className="flex max-h-[94vh] w-full max-w-[52rem] flex-col overflow-hidden rounded-3xl bg-card" onClick={(e) => e.stopPropagation()}>
        <div ref={scrollRef} className="min-h-0 overflow-auto p-5">
          <Button variant="secondary" onClick={onClose} className="tap float-right ml-4 rounded-full px-6 py-3 font-display text-3xl">✕ {t.exit}</Button>
          <h2 className="font-display text-5xl">{menuOn ? menuName(dish.name, product.combo_name) : product.name}</h2>
          {menuOn && <p className="mt-1 font-display text-3xl text-accent">🍔 {dish.name}</p>}
          {descriptionFor(dish, language) && <p className="mt-1 text-xl text-muted-foreground">{descriptionFor(dish, language)}</p>}
          <p className="mt-2 inline-block rounded-full bg-primary px-4 py-1 font-display text-4xl text-primary-foreground">{euro(base)}</p>
          {(() => {
            const info = dishInfo(dish.ingredients, lib, dish.description, dish.name)
            const a = flags.allergens && info.allergens.length > 0, f = flags.frozen && info.frozen
            if (!a && !f) return null
            return <div className="mt-2 space-y-1">
              {a && <p className="text-2xl"><span className="font-bold">{ALLERGENS_TITLE[language]}:</span> {info.allergens.map((id, i) => <span key={id}>{i > 0 ? ", " : ""}<u className="font-bold underline-offset-4">{ALLERGENS.find((y) => y.id === id)![language]}</u></span>)}</p>}
              {f && <p className="text-2xl font-bold text-muted-foreground">❄️ {FROZEN_TEXT[language]}</p>}
            </div>
          })()}
          {(() => {
            const cur = menuOn ? dish : product
            const hosts = all.filter((x) => x.id !== product.id && !x.sold_out && isCombo(x) && x.combo_price !== null && (x.id === cur.id || x.combo_alts.includes(cur.id)))
            if (!hosts.length) return null
            const single = !(hasMenuPrice && asMenu)
            return (
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="ghost" aria-pressed={single} onClick={() => { if (cur.id !== product.id) onSwitch(cur, null); else setAsMenu(false) }} className={`tap h-auto flex-1 whitespace-normal rounded-2xl py-2 font-display text-3xl ${single ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{({ IT: "Solo piatto", EN: "Single item", FR: "Seul", ES: "Solo", DE: "Nur Gericht", AR: "الطبق فقط" } as const)[language]} · {euro(p2(cur))}</Button>
                {hasMenuPrice && <Button variant="ghost" aria-pressed={!single} onClick={() => setAsMenu(true)} className={`tap h-auto flex-1 whitespace-normal rounded-2xl py-2 font-display text-3xl ${!single ? "bg-accent text-accent-foreground" : "bg-muted"}`}><OffersIcon /> {menuName(cur.name, product.combo_name)} · {euro(product.combo_price ?? 0)}</Button>}
                {hosts.map((h) => <Button variant="ghost" key={h.id} onClick={() => onSwitch(h, cur.id)} className="tap h-auto flex-1 whitespace-normal rounded-2xl bg-muted py-2 font-display text-3xl"><OffersIcon /> {menuName(cur.name, h.combo_name)} · {euro(h.combo_price ?? 0)}</Button>)}
              </div>
            )
          })() ?? (hasMenuPrice && (
            <div className="mt-4 flex gap-3">
              {[false, true].map((m) => <Button variant="ghost" key={String(m)} aria-pressed={asMenu === m} onClick={() => setAsMenu(m)} className={`tap h-auto flex-1 whitespace-normal rounded-2xl py-2 font-display text-3xl ${asMenu === m ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{m ? <><OffersIcon /> Menu · {euro(product.combo_price ?? 0)}</> : `${({ IT: "Solo piatto", EN: "Single item", FR: "Seul", ES: "Solo", DE: "Nur Gericht", AR: "الطبق فقط" } as const)[language]} · ${euro(p2(product))}`}</Button>)}
            </div>
          ))}
          {!drawers ? mainBody : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {drawerSteps.map((s, i) => (
                  <button key={`tab-${i}`} type="button" onClick={() => setStep(step === i ? -1 : i)} className={`tap min-w-[11rem] flex-1 rounded-2xl border-4 px-4 py-3 text-left font-display text-3xl ${step === i ? "border-accent bg-accent text-accent-foreground" : s.valid ? "border-success bg-background text-foreground" : "border-border bg-muted text-muted-foreground"}`}>
                    {s.valid && step !== i ? "✓ " : `${i + 1}. `}{s.title}
                  </button>
                ))}
              </div>
              {activeDrawer ? (
                <section className="mt-3 rounded-3xl border-4 border-accent bg-background p-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-display text-4xl">{step + 1}. {activeDrawer.title}</span>
                    <span className="text-2xl text-muted-foreground">{step + 1}/{steps}</span>
                  </div>
                  {activeDrawer.body}
                </section>
              ) : (
                <div className="mt-4 space-y-3">
                  {drawerSteps.map((s, i) => (
                    <button key={`sum-${i}`} type="button" onClick={() => setStep(i)} className={`tap flex w-full flex-col rounded-3xl border-4 p-4 text-left ${s.valid ? "border-success bg-background" : "border-border bg-muted"}`}>
                      <span className="flex w-full items-center justify-between gap-4 font-display text-4xl"><span>{s.valid ? "✓ " : `${i + 1}. `}{s.title}</span><span className="text-2xl">▼</span></span>
                      {s.summary && <span className="mt-1 text-2xl text-muted-foreground">{s.summary}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {lines.length > 0 && (
            <section className="mt-3">
              <h3 className="font-display text-3xl text-muted-foreground"><OffersIcon /> {t.includes}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">{combo.map((x) => <li key={x.id} className="rounded-full bg-muted px-6 py-3 text-2xl font-bold">{x.name}</li>)}</ul>
            </section>
          )}
        </div>
        <div className="shrink-0 border-t-4 border-border bg-card p-4">
          {activeDrawer && <Button variant="ghost" disabled={!activeDrawer.valid} onClick={() => setStep(initial ? -1 : step + 1 < steps ? step + 1 : -1)} className="tap mb-3 h-16 w-full whitespace-normal rounded-2xl bg-success font-display text-3xl text-success-foreground">{initial || step + 1 >= steps ? CX[language].done : CX[language].next}</Button>}
          <Button variant="ghost" disabled={!orderType || !ok} onClick={() => { if (orderType && ok) onAdd([...lines, ...picked, ...chosen], removed, base, menuOn, dish, { asMenu: menuOn, dishId: dish.id, picks, extras, removed }) }} className="whitespace-normal tap h-24 w-full rounded-3xl bg-primary font-display text-5xl text-primary-foreground">{initial ? `💾 ${CX[language].save}` : t.add} · {euro(total)}</Button>
          <Button variant="ghost" onClick={onClose} className={`whitespace-normal tap mt-3 w-full text-2xl ${initial ? "rounded-2xl bg-secondary py-4 font-display text-3xl" : "py-2 text-muted-foreground"}`}>{initial ? `✕ ${CX[language].cancel}` : t.close}</Button>
        </div>
      </div>
    </div>
  )
}

function Compose({ category, lib, onClose, onAdd }: { category: Category; lib: Ingredient[]; onClose: () => void; onAdd: (chosen: Ingredient[]) => void }) {
  const { language, orderType } = useCustomer()
  const t = copy[language]
  const [ids, setIds] = useState<string[]>([])
  const list = customIngredients(category.custom_kind, lib, category.custom_excluded)
  const chosen = list.filter((g) => ids.includes(g.id))
  const total = category.custom_price + chosen.reduce((s, g) => s + g.price, 0)
  const groups = ([["salato", t.savory], ["dolce", t.sweet]] as const).flatMap(([k, title]) => {
    const items = list.filter((g) => g.kind === k)
    const names = [...new Set(items.map((g) => g.group).filter(Boolean))].sort()
    return [...names.map((n) => ({ k: `${k}-${n}`, icon: k === "dolce" ? "🍫" : "🧀", title: n, items: items.filter((g) => g.group === n) })), { k, icon: k === "dolce" ? "🍫" : "🧀", title, items: items.filter((g) => !g.group) }]
  }).filter((g) => g.items.length)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 py-[3vh]" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-[52rem] flex-col overflow-hidden rounded-3xl bg-card" onClick={(e) => e.stopPropagation()}>
        <div className="min-h-0 overflow-auto p-8">
          <h2 className="break-words font-display text-5xl sm:text-7xl">✨ {customTitleFor(category, language)}</h2>
          <p className="mt-2 text-2xl text-muted-foreground">{t.pickIngredients}</p>
          <p className="mt-3 inline-block rounded-full bg-primary px-6 py-2 font-display text-5xl text-primary-foreground">{euro(category.custom_price)}</p>
          {groups.map((g) => (
            <section key={g.k} className="mt-6">
              <h3 className="font-display text-4xl text-muted-foreground">{g.icon} {g.title}</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {g.items.map((x) => {
                  const on = ids.includes(x.id)
                  return <Button variant="ghost" key={x.id} aria-pressed={on} onClick={() => setIds((v) => (on ? v.filter((i) => i !== x.id) : [...v, x.id]))} className={chip(on)}>{on ? "✓ " : "+ "}{ingredientLabel(x.name, lib, language)}{x.price > 0 ? ` · ${euro(x.price)}` : ""}</Button>
                })}
              </div>
            </section>
          ))}
        </div>
        <div className="border-t-4 border-border p-6">
          <Button variant="ghost" disabled={!orderType || !chosen.length} onClick={() => onAdd(chosen)} className="whitespace-normal tap h-24 w-full rounded-3xl bg-primary font-display text-5xl text-primary-foreground">{t.add} · {euro(total)}</Button>
          <Button variant="ghost" onClick={onClose} className="whitespace-normal tap mt-3 w-full py-2 text-2xl text-muted-foreground">{t.close}</Button>
        </div>
      </div>
    </div>
  )
}

function Badge({ p, pos = "right-3 top-3" }: { p: Product; pos?: string }) {
  if (!p.badge_on || !p.badge_text) return null
  return (
    <span className={`absolute ${pos} z-10 -rotate-6 rounded-2xl rounded-br-none border-4 border-background bg-destructive px-4 py-2 font-display text-3xl uppercase leading-none text-destructive-foreground shadow-lg ${p.badge_blink ? "animate-badge" : ""}`}>
      {p.badge_text}
    </span>
  )
}

function HomeBanner() { const { language } = useCustomer(); return <BannerView banner={useBanner()} language={language} /> }
function KioskButton() {
  const { fullscreen, enterKiosk, kioskError } = useCustomer()
  const { data: kb } = useQuery(bannerQueryOptions)
  if (fullscreen || !kb || kb["kiosk_button"] === false) return null
  // Accanto al logo, fuori dal flusso: il logo resta centrato. Su schermi stretti va sotto il logo.
  return <div className="mb-4 flex flex-col items-center gap-2 md:absolute md:right-0 md:top-0 md:mb-0 md:items-end">
    <Button variant="secondary" onClick={() => void enterKiosk()} className="tap h-auto whitespace-normal md:max-w-[10rem]">⛶ Attiva modalità chiosco</Button>
    {kioskError && <span role="alert" className="text-destructive">{kioskError}</span>}
  </div>
}

function CategoryStrip({ cats, onPick, size, initial, light }: { cats: Category[]; onPick: (id: string) => void; size: number; initial?: string | null; light?: boolean }) {
  const tile = TILE[size]!
  const { language } = useCustomer()
  const ref = useRef<HTMLDivElement>(null)
  const [center, setCenter] = useState(0)
  const raf = useRef(0)
  const update = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(measure) }
  const measure = () => {
    const el = ref.current; if (!el) return
    const mid = el.scrollLeft + el.clientWidth / 2
    let best = 0, dist = Infinity
    Array.from(el.querySelectorAll("[data-strip-item]")).forEach((ch, i) => { const c = ch as HTMLElement; const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i } })
    setCenter(best)
  }
  useEffect(() => {
    const el = ref.current
    const i = initial ? cats.findIndex((c) => c.id === initial) : -1
    if (el && i >= 0) {
      const item = el.querySelectorAll("[data-strip-item]")[i] as HTMLElement | undefined
      if (item) { setCenter(i); requestAnimationFrame(() => { el.scrollLeft = item.offsetLeft + item.offsetWidth / 2 - el.clientWidth / 2; update() }) ; return }
    }
    update()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cats.length])
  // Prove da PC: clicca e trascina col mouse; il tocco resta quello nativo.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const onDown = (e: { pointerType: string; clientX: number }) => { if (e.pointerType !== "mouse" || !ref.current) return; drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false }; ref.current.style.scrollSnapType = "none" }
  const onMoveDrag = (e: { pointerType: string; clientX: number }) => { const d = drag.current; const el = ref.current; if (!d || !el) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) d.moved = true; if (d.moved) el.scrollLeft = d.left - dx }
  const onUp = () => { const el = ref.current; if (el) el.style.scrollSnapType = ""; setTimeout(() => { drag.current = null }, 0) }
  return (
    <div ref={ref} onScroll={update} onPointerDown={onDown} onPointerMove={onMoveDrag} onPointerUp={onUp} onPointerLeave={onUp} onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault() } }} onDragStart={(e) => e.preventDefault()} className="relative col-span-full flex snap-x snap-mandatory items-center gap-4 overflow-x-auto py-4 [scrollbar-width:none]">
      <div aria-hidden className={`${light ? "w-[4%]" : "w-[20%]"} shrink-0`} />
      {cats.map((c, i) => (
        <Button variant="ghost" data-strip-item key={c.id} onClick={() => onPick(c.id)} className={`whitespace-normal tap relative shrink-0 snap-center overflow-hidden rounded-3xl ${light ? "border-2 border-transparent bg-secondary hover:border-accent/70 hover:bg-secondary!" : "bg-card hover:bg-secondary!"} hover:text-accent! transition-[opacity,border-color,background-color] duration-300 ${light ? "w-[36%]" : "w-[55%] border-4"} ${i === center ? (light ? "" : "border-accent") : `${light ? "" : "border-transparent hover:border-accent/60"} opacity-70 hover:opacity-100`}`} style={{ height: `${tile.h * 1.15 * (light ? 0.5 : 1)}rem` }}>
          {c.image && <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
          <span style={{ fontSize: `${tile.text * 0.85}rem` }} className="glow relative z-10 font-display leading-none text-accent">{translatedFor(c.name, c.name_tr, language).toUpperCase()}</span>
        </Button>
      ))}
      <div aria-hidden className={`${light ? "w-[4%]" : "w-[20%]"} shrink-0`} />
    </div>
  )
}

const CX = {
  IT: { save: "Salva modifiche", cancel: "Annulla modifiche", last: "Il tuo ultimo ordine", again: "Riordina", edit: "Modifica", next: "Conferma e avanti ➔", done: "Conferma ✓", main: "Piatto principale", menu: "MENU" },
  EN: { save: "Save changes", cancel: "Cancel changes", last: "Your last order", again: "Order again", edit: "Edit", next: "Confirm and next ➔", done: "Confirm ✓", main: "Main dish", menu: "MENU" },
  FR: { save: "Enregistrer", cancel: "Annuler les modifications", last: "Votre dernière commande", again: "Commander à nouveau", edit: "Modifier", next: "Confirmer et suivant ➔", done: "Confirmer ✓", main: "Plat principal", menu: "MENU" },
  ES: { save: "Guardar cambios", cancel: "Cancelar cambios", last: "Tu último pedido", again: "Repetir pedido", edit: "Modificar", next: "Confirmar y seguir ➔", done: "Confirmar ✓", main: "Plato principal", menu: "MENÚ" },
  DE: { save: "Änderungen speichern", cancel: "Änderungen verwerfen", last: "Deine letzte Bestellung", again: "Nochmal bestellen", edit: "Ändern", next: "Bestätigen und weiter ➔", done: "Bestätigen ✓", main: "Hauptgericht", menu: "MENÜ" },
  AR: { save: "حفظ التعديلات", cancel: "إلغاء التعديلات", last: "طلبك الأخير", again: "اطلب مجدداً", edit: "تعديل", next: "تأكيد والتالي ➔", done: "تأكيد ✓", main: "الطبق الرئيسي", menu: "وجبة" },
} as const

// Riepilogo di una voce: nei menu prima il piatto con le sue aggiunte, poi contorno e bevanda.
function CartDetails({ item: i, products, categories }: { item: Omit<CartItem, "id">; products: Product[]; categories: Category[] }) {
  const { language } = useCustomer()
  const t = copy[language]
  const prod = productOf({ id: "", ...i }, products)
  const dish = (i.dishId ? products.find((x) => x.id === i.dishId) : undefined) ?? prod
  const isMenu = !!prod && isCombo(prod) && (i.edit ? i.edit.asMenu : i.name !== prod.name || !!i.dishId)
  const desc = dish ? descriptionFor(dish, language) : ""
  const removed = (i.removed ?? []).map((r) => <li key={"r" + r} className="text-destructive">✕ {t.without} {r}</li>)
  if (!isMenu) return (<>
    <p className="font-display text-5xl">{i.qty} × {i.name}</p>
    {desc && <p className="mt-1 text-2xl text-muted-foreground">{desc}</p>}
    <ul className="mt-2 space-y-1 text-2xl font-bold">{(i.extras ?? []).map((e) => <li key={e} className="text-accent">+ {e.split(" › ").join(" → ")}</li>)}{removed}</ul>
  </>)
  const m = splitMenu({ id: "", ...i }, prod, products, categories)
  const clean = (x: string) => x.replace(/^🍱 /, "").replace(/^\+ /, "+ ")
  return (
    <div className="rounded-2xl border-4 border-accent p-4">
      <p className="flex flex-wrap items-center gap-3"><span className="rounded-full bg-accent px-4 py-1 font-display text-3xl text-accent-foreground"><OffersIcon /> {CX[language].menu}</span><span className="font-display text-5xl">{i.qty} × {i.name}</span></p>
      {dish && <div className="mt-3"><p className="font-display text-4xl">🍔 {dish.name}</p>
        {desc && <p className="text-2xl text-muted-foreground">{desc}</p>}
        <ul className="mt-1 space-y-1 pl-4 text-2xl font-bold">{m.dishExtras.map((e) => <li key={e} className="text-accent">+ {e.split(" › ").join(" → ")}</li>)}{removed}</ul></div>}
      {m.side.length > 0 && <ul className="mt-3 space-y-1 text-2xl font-bold">{m.side.map((x) => <li key={x}>🍟 {clean(x)}</li>)}</ul>}
      {m.drink.length > 0 && <ul className="mt-3 space-y-1 text-2xl font-bold">{m.drink.map((x) => <li key={x}>🥤 {clean(x)}</li>)}</ul>}
    </div>
  )
}
