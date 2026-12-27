import { Notice } from "@/components/Notice";

export default function NotFound() {
  return (
    <Notice eyebrow="No such vault" title="The corridor ends in a wall.">
      There is nothing kept at this address.
    </Notice>
  );
}
