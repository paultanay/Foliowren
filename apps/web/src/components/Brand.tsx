import wren from "./wren.svg";

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2 align-middle text-primary">
      <img alt="" width="38" height="35" src={wren} className="w-8 sm:w-10" />
      <span className="pt-1 font-serif text-[1.52rem] leading-none font-semibold tracking-[-0.055em] sm:text-[1.8rem]">Foliowren</span>
    </span>
  );
}
