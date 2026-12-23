import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { Avatar } from "flowbite-react";
import { photoUrl } from "../pages/recebimento/types";

/* ============================================================
   Arquivos de /uploads exigem Authorization: Bearer.
   Estes helpers baixam o arquivo com o token e devolvem um
   blob: temporário (revogado ao desmontar/trocar o caminho).
============================================================ */

export async function fetchProtectedBlob(pathOrUrl: string): Promise<Blob> {
  const url = photoUrl(pathOrUrl);
  if (!url) throw new Error("Arquivo inválido");
  const token = localStorage.getItem("token");
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error(`Falha ao carregar arquivo (${response.status})`);
  }
  return response.blob();
}

export async function fetchProtectedObjectUrl(
  pathOrUrl: string,
): Promise<string> {
  const blob = await fetchProtectedBlob(pathOrUrl);
  return URL.createObjectURL(blob);
}

/** Abre o arquivo protegido em uma nova aba usando um blob: temporário. */
export async function openProtectedFile(pathOrUrl: string): Promise<void> {
  const url = await fetchProtectedObjectUrl(pathOrUrl);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Devolve um blob: autenticado para o caminho informado. */
export function useProtectedUrl(path?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    let objectUrl: string | null = null;

    if (!path) {
      setUrl(null);
      return;
    }

    fetchProtectedObjectUrl(path)
      .then((criado) => {
        if (ativo) {
          objectUrl = criado;
          setUrl(criado);
        } else {
          URL.revokeObjectURL(criado);
        }
      })
      .catch(() => {
        if (ativo) setUrl(null);
      });

    return () => {
      ativo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  return url;
}

type ProtectedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  path?: string | null;
  fallback?: string;
};

/** <img> que carrega o arquivo de /uploads com o token da sessão. */
export function ProtectedImage({
  path,
  fallback,
  alt = "",
  ...rest
}: ProtectedImageProps) {
  const url = useProtectedUrl(path);
  const src = url ?? fallback ?? "";
  if (!src) return null;
  return <img {...rest} src={src} alt={alt} />;
}

type ProtectedAvatarProps = {
  path?: string | null;
  fallback: string;
  alt?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  rounded?: boolean;
  className?: string;
};

/** Avatar cuja imagem de perfil também vem de /uploads autenticado. */
export function ProtectedAvatar({
  path,
  fallback,
  alt,
  size,
  rounded,
  className,
}: ProtectedAvatarProps) {
  const url = useProtectedUrl(path);
  return (
    <Avatar
      img={url ?? fallback}
      alt={alt}
      size={size}
      rounded={rounded}
      className={className}
    />
  );
}

export default ProtectedImage;
