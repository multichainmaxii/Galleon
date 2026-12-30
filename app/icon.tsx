import { markImage } from "@/components/card/mark";

export const size = { width: 96, height: 96 };
export const contentType = "image/png";
export default function Icon() {
  return markImage(size.width, false);
}
