/** 브라우저에서 사진을 줄인다 (긴 쪽 1600px, 900KB 아래 JPEG). 서버로 보내는 크기 제한 1MB 안에 들고, 위치 정보 같은 사진 속 기록도 지워진다 */
const SIDE = 1600;
const TARGET = 900_000;

export async function shrinkImage(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    for (let side = SIDE; side >= 800; side -= 400) {
      const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * k);
      canvas.height = Math.round(bmp.height * k);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // 투명한 PNG 의 빈 곳
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      for (const q of [0.85, 0.7, 0.55]) {
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= TARGET) return new File([blob], "photo.jpg", { type: "image/jpeg" });
      }
    }
  } finally {
    bmp.close();
  }
  throw new Error("too_big");
}
