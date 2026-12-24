import React, { useEffect, useState } from "react";
import { useAuthStore } from "../../store/authStore";
import avatar from "../../static/user.png";

import {
  Alert,
  Button,
  Modal,
  ModalBody,
  ModalHeader,
  Avatar,
  Label,
  TextInput,
} from "flowbite-react";
import api from "../../api";
import { useProtectedUrl } from "../../components/ProtectedImage";
import { getApiError } from "../receipt/types";

export interface ProfileProps {
  id: number;
  name: string;
  email: string;
  local: number;
  admin: boolean;
  profile_photo: string | null;
}

const FOTO_EXT = ["jpg", "jpeg", "png", "webp"];
const MAX_FOTO_BYTES = 10 * 1024 * 1024;

function extensao(nome: string) {
  const partes = nome.split(".");
  return partes.length > 1 ? partes.pop()!.toLowerCase() : "";
}

function validarNovaSenha(senha: string, username?: string): string | null {
  if (senha.length < 12) {
    return "A nova senha deve ter pelo menos 12 caracteres.";
  }
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    return "A nova senha deve ter pelo menos uma letra e um número.";
  }
  if (username && senha.toLowerCase().includes(username.toLowerCase())) {
    return "A nova senha não pode conter o nome de usuário.";
  }
  return null;
}

function ProfileComponente() {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const loadProfile = useAuthStore((s) => s.loadProfile);
  const avatarUrl = useProtectedUrl(user?.profile_photo);

  const [openModalSenha, setOpenModalSenha] = useState(false);
  const [openModalFoto, setOpenModalFoto] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [fotoArquivo, setFotoArquivo] = useState<File | null>(null);
  const [erroSenha, setErroSenha] = useState("");
  const [sucessoSenha, setSucessoSenha] = useState("");
  const [erroFoto, setErroFoto] = useState("");
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  // --- Upload da foto ---
  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErroFoto("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!FOTO_EXT.includes(extensao(file.name))) {
      setErroFoto("Foto inválida. Use arquivos jpg, jpeg, png ou webp.");
      setFotoArquivo(null);
      return;
    }
    if (file.size > MAX_FOTO_BYTES) {
      setErroFoto("A foto deve ter no máximo 10 MB.");
      setFotoArquivo(null);
      return;
    }

    setFotoArquivo(file);
    setFotoPreview(URL.createObjectURL(file));
  };

  const enviarFoto = async () => {
    setErroFoto("");
    if (!fotoArquivo) {
      setErroFoto("Selecione uma foto para enviar.");
      return;
    }

    const formData = new FormData();
    formData.append("file", fotoArquivo);

    try {
      setEnviandoFoto(true);
      const response = await api.post("/profile/upload-photo", formData);
      const novaFoto = response.data?.profile_photo
        ? String(response.data.profile_photo)
        : null;
      if (novaFoto) updateUser({ profile_photo: novaFoto });
      setFotoArquivo(null);
      setFotoPreview(null);
      setOpenModalFoto(false);
    } catch (err) {
      setErroFoto(
        getApiError(err, "Não foi possível enviar a foto. Tente novamente."),
      );
    } finally {
      setEnviandoFoto(false);
    }
  };

  // --- Trocar senha ---
  const alterarSenha = async () => {
    setErroSenha("");
    setSucessoSenha("");

    if (!senhaAtual) {
      setErroSenha("Informe a senha atual.");
      return;
    }
    const problema = validarNovaSenha(novaSenha, user?.username);
    if (problema) {
      setErroSenha(problema);
      return;
    }

    try {
      const res = await api.put("/profile/change-password", {
        password: senhaAtual,
        new_password: novaSenha,
      });
      const revogadas = Number(res.data?.sessions_revoked ?? 0);
      setSenhaAtual("");
      setNovaSenha("");
      setOpenModalSenha(false);
      setSucessoSenha(
        revogadas > 0
          ? `Senha alterada com sucesso! ${revogadas} outro(s) aparelho(s) foram desconectados.`
          : "Senha alterada com sucesso!",
      );
    } catch (err) {
      setErroSenha(getApiError(err, "Não foi possível alterar a senha."));
    }
  };

  return (
    <div className="m-auto flex w-full max-w-2xl flex-col gap-4 overflow-x-auto rounded-2xl p-4 opacity-95 sm:p-6 dark:bg-gray-800">
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar img={avatarUrl ?? avatar} size="xl" rounded />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {user?.name}
        </h2>
        <p className="text-gray-500">{user?.email}</p>

        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button color="dark" onClick={() => setOpenModalFoto(true)}>
            Trocar foto
          </Button>
          <Button color="dark" onClick={() => setOpenModalSenha(true)}>
            Alterar senha
          </Button>
        </div>

        {sucessoSenha && (
          <Alert color="success" className="mt-2 w-full text-left">
            {sucessoSenha}
          </Alert>
        )}
      </div>

      {/* Modal Trocar Senha */}
      <Modal show={openModalSenha} onClose={() => setOpenModalSenha(false)}>
        <ModalHeader>Alterar Senha</ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-4">
            <div>
              <Label>Digite a senha atual:</Label>
              <Label htmlFor="senhaAtual" />
              <TextInput
                id="senhaAtual"
                type="password"
                value={senhaAtual}
                placeholder="Senha atual"
                onChange={(e) => setSenhaAtual(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Digite a nova senha:</Label>
              <Label htmlFor="novaSenha" />
              <TextInput
                id="novaSenha"
                type="password"
                placeholder="Nova senha"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-gray-500">
                Mínimo de 12 caracteres, com pelo menos uma letra e um número.
                Não pode conter o seu nome de usuário.
              </p>
            </div>
            {erroSenha && <Alert color="failure">{erroSenha}</Alert>}
            <Button color="dark" onClick={alterarSenha}>
              Salvar
            </Button>
          </div>
        </ModalBody>
      </Modal>

      {/* Modal Trocar Foto */}
      <Modal show={openModalFoto} onClose={() => setOpenModalFoto(false)}>
        <ModalHeader>Trocar Foto de Perfil</ModalHeader>
        <ModalBody>
          <div className="flex flex-col items-center gap-4">
            {fotoPreview ? (
              <img
                src={fotoPreview}
                alt="Pré-visualização"
                className="h-32 w-32 rounded-full object-cover"
              />
            ) : (
              <Avatar img={avatarUrl ?? avatar} size="xl" rounded />
            )}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFotoChange}
              className="block w-full cursor-pointer rounded-lg border border-gray-300 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
            />
            <p className="text-xs text-gray-500">
              JPG, JPEG, PNG ou WEBP, até 10 MB.
            </p>
            {erroFoto && (
              <Alert color="failure" className="w-full">
                {erroFoto}
              </Alert>
            )}
            <Button color="green" onClick={enviarFoto} disabled={enviandoFoto}>
              {enviandoFoto ? "Enviando..." : "Enviar Foto"}
            </Button>
          </div>
        </ModalBody>
      </Modal>
    </div>
  );
}

export default function IndexProfile() {
  return (
    <div className="w-full max-w-full px-1 py-2 sm:px-4">
      <ProfileComponente />
    </div>
  );
}
