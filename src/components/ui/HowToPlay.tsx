"use client";

import {lists,type ListId} from "@/lib/lists";
import { useEffect, useId, useRef } from "react";
import { useLocales } from "@/hooks/useLocales";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";

type Props = {
    list?: ListId;
    onClose: () => void;
    num: number;
};

export default function HowToPlay({ onClose, num,list="global" }: Props) {
    const { locale, rich } = useLocales();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    useLockBodyScroll();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            className="instructions-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-auto rounded-3xl border border-(--card-border) bg-(--card-bg) px-5 pb-6 pt-14 text-white sm:px-7"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >
            <button
                type="button"
                className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center rounded-xl border border-(--card-border) hover:bg-[#2d4061] focus-visible:outline-2 focus-visible:outline-[#9be7ff]"
                aria-label={locale("HowToPlay.close")}
                onClick={onClose}
            >
                <span aria-hidden="true">&times;</span>
            </button>
            <h2 id={titleId} className="mb-4 text-2xl font-bold">{locale("HowToPlay.title")}</h2>
            <p className="mb-3">{rich("HowToPlay.instructions", {
                num,
                list: () => <ExternalLink href={{global:"https://demonlist.org/",ill:"https://impossiblelevels.com/",challenge:"https://challengelist.gd/challenges/"}[list]}>{lists[list]}</ExternalLink>,
            })}</p>
            <p className="mb-3">{locale("HowToPlay.video")}</p>
            <p>
                {locale("HowToPlay.tuned")}
                <ExternalLink href="https://discord.gg/H4EU4KvSkR">{locale("main.discord")}</ExternalLink>
                {locale("main.or")}
                <ExternalLink href="https://t.me/only1stumpyy">Telegram</ExternalLink>
            </p>
        </dialog>
    );
}
