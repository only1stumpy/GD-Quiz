"use client";

import {ListPicker} from "@/components/ui/ListPicker";
import { useLocales } from "@/hooks/useLocales";
import { CustomMode } from "@/components/ui/CustomMode";
import { FriendMode } from "@/components/ui/FriendMode";
import { useMode } from "@/hooks/useMode";

export default function Mode({list}:{list:import("@/lib/lists").ListId}) {
  const { locale } = useLocales();
  const flow = useMode(list);
  if (flow.mode !== "custom" && flow.mode !== "friend") {
    return <h1 className="text-4xl font-bold my-10 text-center font-[Russo_One]">{locale("mode.noMode")}</h1>;
  }

  return (
    <div className="min-h-[72vh] flex flex-col items-center justify-start py-12 px-4 text-white">
      <ListPicker list={list} path={"/quiz/"+flow.mode}/>
      {flow.mode === "custom" ? <CustomMode locale={locale} {...flow} /> : <FriendMode locale={locale} {...flow} />}
    </div>
  );
}
