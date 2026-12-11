import type { DndContext, UniqueIdentifier } from "@dnd-kit/core";
import type { ComponentProps } from "react";
import type { AppLocale } from "../i18n/locales";
import type { LevelData } from "../types/level";

type Copy = {
    up: string; down: string; drag: string; instructions: string;
    start: string; over: string; end: string; cancel: string;
};

const copy: Record<AppLocale, Copy> = {
    en: {
        up: "Move {name} up", down: "Move {name} down", drag: "Reorder {name}, position {rank}",
        instructions: "Focus the reorder handle and press Up or Down to move the level one position. You can also use the adjacent Up and Down buttons.",
        start: "Picked up {name}, position {rank}.", over: "{name}, position {rank}.",
        end: "{name} moved to position {rank}.", cancel: "Movement of {name} cancelled.",
    },
    ru: {
        up: "Переместить {name} вверх", down: "Переместить {name} вниз", drag: "Изменить позицию: {name}, место {rank}",
        instructions: "Поставь фокус на ручку и нажми стрелку вверх или вниз. Можно также использовать кнопки «Выше» и «Ниже».",
        start: "Выбран уровень {name}, место {rank}.", over: "{name}, место {rank}.",
        end: "{name}: новое место {rank}.", cancel: "Перемещение уровня {name} отменено.",
    },
    es: {
        up: "Subir {name}", down: "Bajar {name}", drag: "Reordenar {name}, posición {rank}",
        instructions: "Con el control de orden enfocado, usa las flechas arriba o abajo para mover el nivel. También puedes usar los botones contiguos.",
        start: "Seleccionaste {name}, posición {rank}.", over: "{name}, posición {rank}.",
        end: "{name} se movió a la posición {rank}.", cancel: "Movimiento de {name} cancelado.",
    },
    pt: {
        up: "Mover {name} para cima", down: "Mover {name} para baixo", drag: "Reordenar {name}, posição {rank}",
        instructions: "Com o controle de ordem em foco, pressione a seta para cima ou para baixo. Você também pode usar os botões ao lado.",
        start: "{name} selecionado, posição {rank}.", over: "{name}, posição {rank}.",
        end: "{name} foi movido para a posição {rank}.", cancel: "Movimento de {name} cancelado.",
    },
    pl: {
        up: "Przesuń {name} w górę", down: "Przesuń {name} w dół", drag: "Zmień kolejność: {name}, miejsce {rank}",
        instructions: "Ustaw fokus na uchwycie i naciśnij strzałkę w górę lub w dół. Możesz też użyć sąsiednich przycisków.",
        start: "Wybrano {name}, miejsce {rank}.", over: "{name}, miejsce {rank}.",
        end: "{name}: nowe miejsce {rank}.", cancel: "Anulowano przesuwanie {name}.",
    },
    de: {
        up: "{name} nach oben schieben", down: "{name} nach unten schieben", drag: "{name} verschieben, Platz {rank}",
        instructions: "Fokussiere den Griff und drücke Pfeil nach oben oder unten. Du kannst auch die Schaltflächen daneben nutzen.",
        start: "{name} aufgenommen, Platz {rank}.", over: "{name}, Platz {rank}.",
        end: "{name} wurde auf Platz {rank} verschoben.", cancel: "Verschieben von {name} abgebrochen.",
    },
    tr: {
        up: "{name} seviyesini yukarı taşı", down: "{name} seviyesini aşağı taşı", drag: "{name} seviyesini sırala, sıra {rank}",
        instructions: "Sıralama tutamacına odaklanıp yukarı veya aşağı ok tuşuna bas. Yanındaki düğmeleri de kullanabilirsin.",
        start: "{name} seçildi, sıra {rank}.", over: "{name}, sıra {rank}.",
        end: "{name} seviyesi {rank}. sıraya taşındı.", cancel: "{name} seviyesini taşıma iptal edildi.",
    },
    id: {
        up: "Pindahkan {name} ke atas", down: "Pindahkan {name} ke bawah", drag: "Urutkan {name}, posisi {rank}",
        instructions: "Fokuskan pegangan pengurutan, lalu tekan panah atas atau bawah. Kamu juga bisa memakai tombol di sebelahnya.",
        start: "{name} dipilih, posisi {rank}.", over: "{name}, posisi {rank}.",
        end: "{name} dipindahkan ke posisi {rank}.", cancel: "Pemindahan {name} dibatalkan.",
    },
};

export function rankingText(locale: AppLocale, key: keyof Copy, name: string, rank?: number) {
    return copy[locale][key].replace(/\{(name|rank)\}/g, (_, field) => field === "name" ? name : String(rank ?? ""));
}

export function rankingAccessibility(
    locale: AppLocale,
    watched: Pick<LevelData, "id" | "name">[],
): NonNullable<ComponentProps<typeof DndContext>["accessibility"]> {
    const positions = new Map<UniqueIdentifier, {name: string; index: number}>();
    watched.forEach(({id, name}, index) => positions.set(id, {name, index}));
    return {
        screenReaderInstructions: {draggable: copy[locale].instructions},
        announcements: {
            onDragStart({active}) {
                const item = positions.get(active.id);
                return item && rankingText(locale, "start", item.name, item.index + 1);
            },
            onDragOver({active, over}) {
                const item = positions.get(active.id);
                const target = over && positions.get(over.id);
                return item && target ? rankingText(locale, "over", item.name, target.index + 1) : undefined;
            },
            onDragEnd({active, over}) {
                const item = positions.get(active.id);
                if (!item) return;
                const target = over && positions.get(over.id);
                return target
                    ? rankingText(locale, "end", item.name, target.index + 1)
                    : rankingText(locale, "cancel", item.name);
            },
            onDragCancel({active}) {
                const item = positions.get(active.id);
                return item && rankingText(locale, "cancel", item.name);
            },
        },
    };
}

export function rankingArrowDelta(key: string): -1 | 0 | 1 {
    return key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
}
