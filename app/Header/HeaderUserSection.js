"use client";

import Tippy from "@tippyjs/react";
import Link from "next/link";
import Avatar from "../_roxel/Avatar";
import Names from "../_roxel/Names";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBell, faWrench } from "@fortawesome/free-solid-svg-icons";

const wrench = faWrench.icon;

export default function HeaderUserSection({ session, isAdmin, me, news }) {
    const alerts = [
        [news.friends, "1 friend request", "friend requests", "/users/friends/friend-requests"], [news.messages, "1 new message", "new messages", "/my/messages"],
        [news.trades, "1 trade offer", "trade offers", "/trades"], [news.joins, "1 request to join your community", "requests to join your communities", "/my/groups"],
    ].filter(([n]) => n > 0);
    return (
        <>
        <Link href={`/users/${session.userData.id}/profile`} className="flex items-center gap-2 mr-3 text-xs font-bold hover:no-underline">
          <span className="w-7 h-7 rounded-full overflow-hidden bg-gray-200"><Avatar view="head" skin={me.skin_color} items={me.worn} className="w-full h-full" label="" /></span>
          <span className="hidden sm:block"><Names user={me} /></span>
        </Link>
            <Tippy
              trigger="click"
              className="p-0 mr-4 text-neutral-400 bg-neutral-900 w-[320px] max-h-96 overflow-y-auto"
              content={(
                <div className="text-sm">
                  <div className="flex p-3 font-bold text-white"><span className="flex-1">Notifications</span></div>
                  {alerts.length === 0 && <div className="p-6 text-center">You&apos;re all caught up.</div>}
                  {alerts.map(([n, one, many, href]) => <a key={href} href={href} className="block p-3 border-t border-neutral-700 text-white hover:no-underline hover:bg-white hover:bg-opacity-10">{n === 1 ? one : `${n} ${many}`}</a>)}
                </div>
              )}
            >
              <button type="button" aria-label="Notifications"
                className="relative w-8 h-8 rounded-lg bg-white bg-opacity-0 hover:bg-opacity-20 mr-2"
              >
                <FontAwesomeIcon icon={faBell} className="text-xl" />{alerts.length > 0 && <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-[11px] font-bold flex items-center justify-center">{alerts.reduce((n, a) => n + a[0], 0)}</span>}
              </button>
            </Tippy>
            <Tippy
              trigger="click"
              className="p-0 mr-4 text-neutral-400 bg-neutral-700 font-medium text-lg"
              content={(
                <div dangerouslySetInnerHTML={{
                  __html: `
                  <a href="/upgrades/robux" class="settings-menu-item">
                    Buy Rox
                  </a>
                  <a href="/my/transactions" class="settings-menu-item">
                    My Transactions
                  </a>
                  <a href="/redeem" class="settings-menu-item">
                    Redeem Roxel Codes
                  </a>
                  `,
                }}
                />
              )}
            >
              <a
                className="p-[2.5px] pr-[3px] rounded-lg hover:no-underline bg-white bg-opacity-0 hover:bg-opacity-20 flex items-center"
              >
                <span className="icon-spritesheet-5 icon-robux" />
                <span className="font-medium ml-1">{session.userData.robux.toLocaleString("en-US")}</span>
              </a>
            </Tippy>
            <Tippy
              trigger="click"
              className="p-0 mr-4 text-neutral-400 bg-neutral-700 font-medium text-lg"
              content={(
                <div dangerouslySetInnerHTML={{
                  __html: `
                  ${isAdmin ? `<a href="/admin" class="settings-menu-item"><svg viewBox="0 0 ${wrench[0]} ${wrench[1]}" width="18" height="18" fill="currentColor" aria-hidden="true" style="display:inline;margin:-3px 8px 0 0"><path d="${wrench[4]}"/></svg>Admin</a>` : ""}
                  <a href="/my/account" class="settings-menu-item">
                    Settings
                  </a>
                  <a href="/crossdevicelogin/ConfirmCode" class="settings-menu-item">
                    Quick Log In
                  </a>
                  <a href="/info/help" class="settings-menu-item">
                    Help
                  </a>
                  <a href="/logout" class="settings-menu-item">
                    Logout
                  </a>
                `,
                }}
                />
              )}
            >
              <a
                className="ml-3 p-[2.5px] pr-[3px] rounded bg-white bg-opacity-0 hover:bg-opacity-20"
              >
                <span className="icon-spritesheet icon-settings" />
              </a>
            </Tippy>
        </>
    )
}
