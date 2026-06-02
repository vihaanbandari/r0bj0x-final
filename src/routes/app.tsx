import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Home, User, Plus, MessageCircle, Users, Shirt, Package,
  ArrowLeftRight, UsersRound, BookOpen, Store, Search, Bell,
  Settings as SettingsIcon, Send, Check, Info, Loader2,
} from "lucide-react";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import robuxAsset from "@/assets/robux.png.asset.json";
import robloxLogoAsset from "@/assets/roblox-logo.png.asset.json";
import plusIconAsset from "@/assets/plus-icon.png.asset.json";
import {
  searchRobloxUser,
  searchRobloxUsersByPrefix,
  getRobloxFriends,
} from "@/lib/roblox.functions";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Robux — Roblox" },
      { name: "description", content: "Buy Robux and enjoy up to 25% more with Roblox Plus." },
    ],
  }),
  component: Index,
});

const RobuxIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <img src={robuxAsset.url} alt="Robux" className={className} />
);

const navItems = [
  { icon: Home, label: "Home" },
  { icon: User, label: "Profile" },
  { icon: Plus, label: "Roblox Plus" },
  { icon: MessageCircle, label: "Messages", badge: "105" },
  { icon: Users, label: "Friends", badge: "23" },
  { icon: Shirt, label: "Avatar" },
  { icon: Package, label: "Inventory" },
  { icon: ArrowLeftRight, label: "Trade" },
  { icon: UsersRound, label: "Communities" },
  { icon: BookOpen, label: "Blog" },
  { icon: Store, label: "Official Store" },
];

const plusPackages = [
  {
    name: "Roblox Plus", price: "$4.99", oldPrice: null, cta: "Try it for free", primary: true,
    perks: [
      { icon: Check, text: "10% off in-game items, avatars and more" },
      { icon: Check, text: "Free private servers" },
      { icon: RobuxIcon, text: "Send Robux for free" },
    ],
  },
  {
    name: "Plus 500", price: "$8.99", oldPrice: "$9.98", cta: "$8.99/month", primary: false,
    perks: [
      { icon: Check, text: "All exclusive perks and discounts in Plus" },
      { icon: RobuxIcon, text: "500 Robux every month" },
      { icon: Check, text: "$9.98 value" },
    ],
  },
  {
    name: "Plus 1000", price: "$12.99", oldPrice: "$14.98", cta: "$12.99/month", primary: false,
    perks: [
      { icon: Check, text: "All exclusive perks and discounts in Plus" },
      { icon: RobuxIcon, text: "1,000 Robux every month" },
      { icon: Check, text: "$14.98 value" },
    ],
  },
];

const bonusPackages = [
  { amount: "24,000", old: "22,500", more: "+ 1500 more", price: "$199.99" },
  { amount: "11,000", old: "10,000", more: "+ 1000 more", price: "$99.99" },
  { amount: "5,250", old: "4,500", more: "+ 750 more", price: "$49.99" },
  { amount: "3,625", old: "3,150", more: "+ 475 more", price: "$34.99" },
  { amount: "2,000", old: "1,700", more: "+ 300 more", price: "$19.99" },
];

const robuxPackages = [
  { amount: "1,500", old: "1,200", more: "+ 300 more", price: "$14.99" },
  { amount: "1,000", old: "800", more: "+ 200 more", price: "$9.99" },
  { amount: "500", old: "400", more: "+ 100 more", price: "$4.99" },
];

const faqs = [
  { q: "What are Robux?", a: "Robux is the virtual currency used across Roblox to buy items, upgrades, and experiences." },
  { q: "Where are my Robux?", a: "Your Robux balance appears in the top right of every page and on your profile." },
  { q: "Do Robux expire?", a: "No — Robux do not expire as long as your account remains active." },
  { q: "How to redeem your gift card?", a: "Head to roblox.com/redeem, sign in, and enter the PIN on the back of your card." },
];

function Index() {
  type RobloxUser = { id: number; name: string; displayName: string; avatarUrl: string | null };

  const [username, setUsername] = useState("hanu873");
  const [currentUser, setCurrentUser] = useState<RobloxUser | null>(null);
  const [balance, setBalance] = useState(90000);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  // Settings dialog local state
  const [settingsUsername, setSettingsUsername] = useState(username);
  const [settingsBalance, setSettingsBalance] = useState(balance);
  const [settingsLookup, setSettingsLookup] = useState<RobloxUser | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);

  // Send dialog state
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<RobloxUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [friends, setFriends] = useState<RobloxUser[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [sendStep, setSendStep] = useState<"select" | "amount" | "success">("select");
  const [sendTarget, setSendTarget] = useState<RobloxUser | null>(null);
  const [sendAmount, setSendAmount] = useState<number>(200);

  const searchFn = useServerFn(searchRobloxUser);
  const prefixFn = useServerFn(searchRobloxUsersByPrefix);
  const friendsFn = useServerFn(getRobloxFriends);

  // Resolve initial username -> currentUser on mount
  useEffect(() => {
    let cancelled = false;
    searchFn({ data: { username } })
      .then((res) => {
        if (!cancelled && res.user) setCurrentUser(res.user);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced username lookup while typing in Settings
  useEffect(() => {
    if (!settingsOpen) return;
    const q = settingsUsername.trim();
    if (!q) {
      setSettingsLookup(null);
      setSettingsError(null);
      return;
    }
    setSettingsLoading(true);
    setSettingsError(null);
    const t = setTimeout(async () => {
      try {
        const res = await searchFn({ data: { username: q } });
        if (res.user) {
          setSettingsLookup(res.user);
          setSettingsError(null);
        } else {
          setSettingsLookup(null);
          setSettingsError(res.error ?? "User not found");
        }
      } catch (e) {
        setSettingsError(e instanceof Error ? e.message : "Lookup failed");
      } finally {
        setSettingsLoading(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [settingsUsername, settingsOpen, searchFn]);

  const openSettings = () => {
    setSettingsUsername(username);
    setSettingsBalance(balance);
    setSettingsLookup(currentUser);
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const saveSettings = () => {
    setUsername(settingsUsername.trim() || username);
    setBalance(Number.isFinite(settingsBalance) ? settingsBalance : balance);
    if (settingsLookup) setCurrentUser(settingsLookup);
    setSettingsOpen(false);
  };

  // Load friends when Send dialog opens
  useEffect(() => {
    if (!sendOpen || !currentUser) return;
    setFriendsLoading(true);
    friendsFn({ data: { userId: currentUser.id } })
      .then((res) => setFriends(res.friends))
      .catch(() => setFriends([]))
      .finally(() => setFriendsLoading(false));
  }, [sendOpen, currentUser, friendsFn]);

  // Debounced prefix search while typing in Send dialog
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await prefixFn({ data: { keyword: q, limit: 5 } });
        setResults(res.users);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery, prefixFn]);

  const resetSend = () => {
    setSearchQuery("");
    setResults([]);
    setSendStep("select");
    setSendTarget(null);
    setSendAmount(200);
  };

  const pickRecipient = (u: RobloxUser) => {
    setSendTarget(u);
    setSendAmount(200);
    setSendStep("amount");
    setSearchQuery("");
    setResults([]);
  };

  const confirmSend = () => {
    if (!sendTarget) return;
    const amt = Math.min(sendAmount, balance);
    if (amt <= 0) return;
    setBalance((b) => Math.max(0, b - amt));
    setSendStep("success");
  };

  const balanceShort = balance >= 1000 ? `${Math.floor(balance / 1000)}k` : balance;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="flex h-full items-center gap-8 px-6">
          <div className="flex items-center gap-8">
            <img src={robloxLogoAsset.url} alt="Roblox" className="h-10 w-auto" />
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {["Charts", "Marketplace", "Create", "Robux"].map((l) => (
                <a key={l} href="#" className="text-foreground/90 hover:text-foreground">{l}</a>
              ))}
            </nav>
          </div>
          <div className="flex-1 max-w-2xl mx-auto relative">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Search"
              className="w-full h-10 rounded-full bg-secondary pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-sm">
              {currentUser?.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt="" className="w-7 h-7 rounded-full bg-muted object-cover" />
              ) : (
                <div className="w-7 h-7 rounded-full bg-muted" />
              )}
              <span className="font-medium">{username}</span>
            </div>
            <button className="relative">
              <Bell className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">9</span>
            </button>
            <div className="flex items-center gap-1.5 bg-secondary rounded-full px-3 py-1.5 text-sm font-semibold">
              <RobuxIcon className="w-4 h-4" />
              {balanceShort}
            </div>
            <button onClick={openSettings} aria-label="Settings">
              <SettingsIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 border-r border-border min-h-[calc(100vh-4rem)] p-3">
          <div className="flex items-center gap-3 p-3 mb-2 rounded-lg bg-secondary">
            {currentUser?.avatarUrl ? (
              <img src={currentUser.avatarUrl} alt="" className="w-9 h-9 rounded-full bg-muted object-cover" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-muted" />
            )}
            <span className="font-bold">{username}</span>
          </div>
          <nav className="flex flex-col gap-1">
            {navItems.map(({ icon: Icon, label, badge }) => (
              <a
                key={label}
                href="#"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary transition-colors"
              >
                <Icon className="w-5 h-5" />
                <span className="flex-1">{label}</span>
                {badge && (
                  <span className="text-[11px] font-bold bg-muted px-2 py-0.5 rounded-full">{badge}</span>
                )}
              </a>
            ))}
          </nav>
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0">
          {/* Hero */}
          <section className="relative overflow-hidden border-b border-border">
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)",
                backgroundSize: "60px 60px",
                transform: "perspective(600px) rotateX(60deg) scale(1.5)",
                transformOrigin: "center bottom",
              }}
            />
            <div className="relative px-6 lg:px-12 py-20 lg:py-28">
              <div className="absolute top-6 right-6 lg:top-10 lg:right-10 flex items-center gap-3 bg-card/80 backdrop-blur rounded-full pl-4 pr-1.5 py-1.5 border border-border">
                <div className="flex items-center gap-1.5 font-semibold">
                  <RobuxIcon className="w-4 h-4" />
                  {balance.toLocaleString()}
                </div>
                <button
                  onClick={() => setSendOpen(true)}
                  className="flex items-center gap-1.5 bg-secondary hover:bg-muted rounded-full px-3 py-1.5 text-sm font-medium"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </div>
              <h2 className="text-5xl md:text-7xl font-black text-center max-w-4xl mx-auto leading-tight tracking-tight">
                Enjoy up to 25% more Robux
              </h2>
            </div>
          </section>

          <div className="px-6 lg:px-12 py-10 space-y-14">
            {/* New on Roblox */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <img src={plusIconAsset.url} alt="" className="w-8 h-8" />
                  <h3 className="text-2xl font-bold">New on Roblox</h3>
                </div>
                <a href="#" className="text-sm font-medium underline-offset-4 hover:underline">Learn more</a>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                {plusPackages.map((pkg) => (
                  <div key={pkg.name} className="bg-card border border-border rounded-2xl p-6 flex flex-col">
                    <div className="flex items-start justify-between mb-6">
                      <h4 className="text-xl font-bold">{pkg.name}</h4>
                      <div className="text-right">
                        {pkg.oldPrice && <span className="text-muted-foreground line-through text-sm mr-2">{pkg.oldPrice}</span>}
                        <span className="font-bold">{pkg.price}</span>
                      </div>
                    </div>
                    <ul className="space-y-3 flex-1 mb-6">
                      {pkg.perks.map((p, i) => {
                        const PIcon = p.icon;
                        return (
                          <li key={i} className="flex items-center gap-3 text-sm">
                            <PIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                            <span>{p.text}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <Button
                      className={
                        pkg.primary
                          ? "w-full h-12 rounded-xl text-base font-semibold"
                          : "w-full h-12 rounded-xl text-base font-semibold bg-secondary hover:bg-muted text-foreground"
                      }
                    >
                      {pkg.cta}
                    </Button>
                  </div>
                ))}
              </div>
            </section>

            {/* Bonus item */}
            <section>
              <h3 className="text-2xl font-bold mb-6">Bonus item we picked for you</h3>
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div
                  className="relative h-44 bg-gradient-to-r from-amber-900/40 via-orange-700/30 to-emerald-800/40 flex items-center px-8 gap-6"
                >
                  <div className="w-28 h-28 rounded-full bg-gradient-to-br from-blue-500 to-blue-900 flex items-center justify-center text-2xl font-black text-amber-300 border-4 border-blue-300 shadow-xl">
                    x2
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-2xl font-bold">
                      Build A Boat For Treasure <Info className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="text-lg text-foreground/80">Gold Multiplier</div>
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {bonusPackages.map((p) => (
                    <PackageRow key={p.amount} {...p} />
                  ))}
                </div>
              </div>
            </section>

            {/* Robux packages */}
            <section>
              <h3 className="text-2xl font-bold mb-6">Robux packages</h3>
              <div className="bg-card border border-border rounded-2xl divide-y divide-border">
                {robuxPackages.map((p) => (
                  <PackageRow key={p.amount} {...p} />
                ))}
              </div>
            </section>

            {/* FAQ */}
            <section>
              <h3 className="text-2xl font-bold mb-6">FAQ</h3>
              <Accordion type="single" collapsible className="space-y-3">
                {faqs.map((f, i) => (
                  <AccordionItem key={i} value={`q-${i}`} className="bg-card border border-border rounded-2xl px-6 border-b">
                    <AccordionTrigger className="text-lg font-bold hover:no-underline py-5">
                      {f.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground pb-5">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>

              <p className="text-sm text-muted-foreground mt-8 leading-relaxed">
                When you buy Robux you receive only a limited, non-refundable, non-transferable, revocable license to use Robux, which has no value in real currency. By selecting the Premium subscription package, (1) you agree that you are over 18 and that you authorize us to charge your account every month until you cancel the subscription, and (2) you represent that you understand and agree to the <b>Terms of Use</b>, which includes an agreement to arbitrate any dispute between you and Roblox, and <b>Privacy Policy</b>. You can cancel at any time by clicking "Cancel subscription" on the <b>billing tab</b> of the setting page. If you cancel, you will still be charged for the current billing period. See <b>Terms of Use</b> for other limitations.
              </p>
            </section>

            <footer className="border-t border-border pt-8 pb-12">
              <div className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm font-medium">
                {["About Us", "Jobs", "Blog", "Parents", "Buy Gift Cards", "Help", "Terms", "Accessibility", "Privacy", "Your Privacy Choices", "Sitemap"].map(l => (
                  <a key={l} href="#" className="hover:underline">{l}</a>
                ))}
              </div>
            </footer>
          </div>
        </main>
      </div>

      {/* Settings dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-md p-6 rounded-2xl">
          <h3 className="text-xl font-bold mb-6">Settings</h3>
          <div className="flex items-start gap-4 mb-6">
            <div className="w-20 h-20 rounded-full bg-muted overflow-hidden flex items-center justify-center text-3xl text-muted-foreground shrink-0">
              {settingsLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : settingsLookup?.avatarUrl ? (
                <img src={settingsLookup.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                "?"
              )}
            </div>
            <div className="flex-1 space-y-2">
              <label className="text-sm font-semibold">Roblox username</label>
              <Input
                value={settingsUsername}
                onChange={(e) => setSettingsUsername(e.target.value)}
                className="h-11 rounded-lg ring-2 ring-ring"
              />
              {settingsError && (
                <p className="text-xs text-destructive">{settingsError}</p>
              )}
              {settingsLookup && !settingsError && (
                <p className="text-xs text-muted-foreground truncate">
                  {settingsLookup.displayName} (@{settingsLookup.name})
                </p>
              )}
            </div>
          </div>
          <div className="space-y-2 mb-6">
            <label className="text-sm font-semibold">Robux balance</label>
            <div className="relative">
              <RobuxIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="number"
                value={settingsBalance}
                onChange={(e) => setSettingsBalance(Number(e.target.value))}
                className="h-11 rounded-lg pl-9"
              />
            </div>
          </div>
          <Button onClick={saveSettings} className="w-full h-12 rounded-xl text-base font-semibold">
            Save
          </Button>
        </DialogContent>
      </Dialog>

      {/* Send Robux dialog */}
      <Dialog
        open={sendOpen}
        onOpenChange={(o) => {
          setSendOpen(o);
          if (!o) resetSend();
        }}
      >
        <DialogContent className="sm:max-w-lg p-0 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-6 pt-6 pb-4">
            <div className="flex items-center gap-2">
              <img src={plusIconAsset.url} alt="" className="w-6 h-6" />
              <h3 className="text-xl font-bold">Send Robux</h3>
            </div>
            <div className="flex items-center gap-3 mr-8">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <RobuxIcon className="w-4 h-4" />
                {balance.toLocaleString()}
              </div>
            </div>
          </div>

          {sendStep === "select" && (
            <>
          <div className="px-6 pb-2 relative">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by username"
              className={`h-12 rounded-xl bg-secondary border-0 text-base ${searchQuery ? "ring-2 ring-primary" : ""}`}
            />
            {searchQuery.trim() && (
              <div className="absolute left-6 right-6 mt-2 bg-card border border-border rounded-2xl shadow-xl z-10 overflow-hidden">
                {searching && results.length === 0 ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : results.length === 0 ? (
                  <div className="px-4 py-4 text-sm text-muted-foreground">No users found</div>
                ) : (
                  results.slice(0, 5).map((u) => (
                    <UserRow key={u.id} user={u} onClick={() => pickRecipient(u)} />
                  ))
                )}
              </div>
            )}
          </div>

          <div className="px-6 pt-4 pb-6 max-h-[60vh] overflow-y-auto">
            <h4 className="text-sm font-bold mb-3">
              My friends {friendsLoading ? "" : `(${friends.length})`}
            </h4>
            {friendsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : friends.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No friends found for this account.
              </p>
            ) : (
              <div className="space-y-1">
                {friends.map((f) => (
                  <UserRow key={f.id} user={f} compact onClick={() => pickRecipient(f)} />
                ))}
              </div>
            )}
          </div>
            </>
          )}

          {sendStep === "amount" && sendTarget && (
            <div className="px-6 pb-8 pt-2 flex flex-col items-center">
              {sendTarget.avatarUrl ? (
                <img src={sendTarget.avatarUrl} alt="" className="w-20 h-20 rounded-full bg-muted object-cover" />
              ) : (
                <div className="w-20 h-20 rounded-full bg-muted" />
              )}
              <div className="mt-3 font-bold text-base">{sendTarget.displayName}</div>
              <div className="mt-6 flex items-center gap-3">
                <RobuxIcon className="w-8 h-8" />
                <input
                  type="number"
                  value={sendAmount}
                  onChange={(e) => setSendAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="bg-transparent text-4xl font-black w-40 outline-none text-center"
                />
              </div>
              <div className="mt-5 flex items-center gap-2 flex-wrap justify-center">
                {[25, 50, 100, 200].map((v) => (
                  <button
                    key={v}
                    onClick={() => setSendAmount(v)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-secondary hover:bg-muted ${
                      sendAmount === v ? "ring-2 ring-foreground" : ""
                    }`}
                  >
                    <RobuxIcon className="w-3.5 h-3.5" />
                    {v}
                  </button>
                ))}
              </div>
              <Button
                onClick={confirmSend}
                disabled={sendAmount <= 0 || sendAmount > balance}
                className="w-full h-12 rounded-xl text-base font-semibold mt-8"
              >
                Next
              </Button>
            </div>
          )}

          {sendStep === "success" && sendTarget && (
            <div className="px-6 pb-10 pt-4 flex flex-col items-center text-center">
              <div className="w-20 h-20 rounded-full bg-green-500 flex items-center justify-center">
                <Check className="w-10 h-10 text-white" strokeWidth={3} />
              </div>
              <h4 className="mt-5 text-2xl font-black">Robux Sent!</h4>
              <p className="mt-2 text-sm text-muted-foreground">
                You sent {sendAmount.toLocaleString()} Robux to {sendTarget.name}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PackageRow({ amount, old, more, price }: { amount: string; old: string; more: string; price: string }) {
  return (
    <div className="flex items-center justify-between px-6 py-5">
      <div className="flex items-center gap-3 flex-wrap">
        <RobuxIcon className="w-6 h-6" />
        <span className="text-2xl font-bold">{amount}</span>
        <span className="flex items-center gap-1 text-muted-foreground line-through text-sm">
          <RobuxIcon className="w-3.5 h-3.5" />{old}
        </span>
        <span className="text-xs font-semibold bg-secondary rounded-full px-3 py-1">{more}</span>
      </div>
      <button className="bg-secondary hover:bg-muted rounded-lg px-5 py-2.5 font-semibold text-sm">
        {price}
      </button>
    </div>
  );
}

function UserRow({
  user,
  compact = false,
  onClick,
}: {
  user: { id: number; name: string; displayName: string; avatarUrl: string | null };
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-secondary transition-colors text-left"
    >
      {user.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt=""
          className="w-10 h-10 rounded-full bg-muted object-cover shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-muted shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate text-sm">{user.displayName}</div>
        {!compact && (
          <div className="text-xs text-muted-foreground truncate">@{user.name}</div>
        )}
      </div>
    </button>
  );
}
