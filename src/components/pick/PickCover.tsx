import { catClass, type CategoryId } from "@/lib/categories";
import { CategoryShape } from "@/components/ui/CategoryShape";

/** 코리아픽 커버. 사진이 없으면 카테고리 색과 도형으로 채운다 (사진 주소는 관리자가 넣은 외부 주소라 next/image 를 쓰지 않는다) */
export function PickCover({ url, category, className = "", eager = false }: { url: string | null; category: CategoryId; className?: string; eager?: boolean }) {
  return (
    <span className={`${catClass(category)} relative block overflow-hidden bg-cat-soft ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading={eager ? "eager" : "lazy"} className="block h-full w-full object-cover" />
      ) : (
        <CategoryShape category={category} className="absolute -right-[8%] -bottom-[18%] h-[90%] w-auto fill-cat" />
      )}
    </span>
  );
}
