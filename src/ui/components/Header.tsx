import { UserButton } from "@clerk/react";
import { ArrowLeft, Moon, Settings, Sun } from "lucide-react";
import { saveSettings, useSettings } from "../../services/settings";
import { authOff } from "../../services/user";
import { go } from "../router";
import { Button } from "./Button";

export function Header({ back, title }: { back?: string; title?: string }) {
  const { dark } = useSettings();
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 bg-bg/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
      {back !== undefined ? (
        <Button variant="secondary" size="icon" aria-label="Back" onClick={() => go(back)}>
          <ArrowLeft className="size-5" />
        </Button>
      ) : (
        <a href="#/" className="flex items-center gap-2 min-h-11" aria-label="Screening Desk home">
          <img src="/logo.svg" alt="" className="size-8" />
          <span className="font-display font-semibold tracking-tight">Screening Desk</span>
        </a>
      )}
      {title && <h1 className="truncate text-base">{title}</h1>}
      <div className="ml-auto flex gap-2">
        <Button variant="secondary" size="icon" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => saveSettings({ dark: !dark })}>
          {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </Button>
        <Button variant="secondary" size="icon" aria-label="Settings" onClick={() => go("/settings")}>
          <Settings className="size-5" />
        </Button>
        {!authOff && (
          <div className="grid size-11 place-items-center">
            <UserButton />
          </div>
        )}
      </div>
    </header>
  );
}
