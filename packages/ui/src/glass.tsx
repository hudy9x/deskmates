// Icon kính, mỗi màn một hình. File SVG do design/glass-icons/make.mjs tạo ra, đừng sửa thẳng.
// Dùng <img> để id trong các SVG không đụng nhau. Nên từ 40px trở lên, nhỏ hơn thì dùng Icon.
const SRC = {
  register: new URL('./glass/register.svg', import.meta.url).href,
  login: new URL('./glass/login.svg', import.meta.url).href,
  bot: new URL('./glass/bot.svg', import.meta.url).href,
  project: new URL('./glass/project.svg', import.meta.url).href,
  office: new URL('./glass/office.svg', import.meta.url).href,
};
export type GlassName = keyof typeof SRC;
/** Cỡ đặt thẳng trên thẻ, để luật img của khung bên ngoài không kéo giãn được. */
export const Glass = ({ name, size = 72 }: { name: GlassName; size?: number }) => <img className="gls" src={SRC[name]} style={{ width: size, height: size }} alt="" draggable={false} />;
