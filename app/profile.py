import time
from typing import Optional

import bcrypt
import pyotp
import segno
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import ACTIVE_SESSIONS, encerrar_sessao, verificar_autenticacao
from app.config import get_db
from app.models import (
    Categoria,
    FinancialInsight,
    InvestmentAsset,
    InvestmentHistory,
    InvestmentInsight,
    InvestmentMetric,
    InvestmentTransaction,
    Tipo,
    Transacao,
    User,
)
from app.transactions import get_user_by_username

router = APIRouter(prefix="/api/profile", tags=["Perfil"])


def _hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


class UserProfileResponse(BaseModel):
    username: str
    name: Optional[str] = None
    email: Optional[str] = None
    ai_provider: Optional[str] = None
    api_key: Optional[str] = None


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None


class UpdatePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class UpdateAiConfigRequest(BaseModel):
    ai_provider: Optional[str] = None
    api_key: Optional[str] = None


class MfaResetRequest(BaseModel):
    password: Optional[str] = None
    via_google: bool = False


class MfaConfirmRequest(BaseModel):
    code: str


# Configurações de 2FA aguardando confirmação do código do novo autenticador.
# Em memória, como as sessões: expira em 10 minutos e é perdida em restart,
# o que apenas exige gerar um novo QR Code. O segredo só substitui o atual
# após a confirmação de um código válido — um QR não escaneado não derruba
# o acesso do usuário.
MFA_PENDING: dict[str, tuple[str, float]] = {}
MFA_PENDING_TTL_SECONDS = 600

# Autorizações recentes de identidade Google para regenerar o 2FA, vinculadas
# à sessão atual. Uso único e TTL curto — são uma alternativa à senha para
# contas que entraram pelo Google e não conhecem a senha local.
MFA_GOOGLE_AUTH: dict[str, tuple[str, float]] = {}
MFA_GOOGLE_TTL_SECONDS = 300


def marcar_mfa_google_autorizado(session_token: str, username: str) -> None:
    agora = time.time()
    for token, (_, expira_em) in list(MFA_GOOGLE_AUTH.items()):
        if expira_em <= agora:
            MFA_GOOGLE_AUTH.pop(token, None)
    MFA_GOOGLE_AUTH[session_token] = (username, agora + MFA_GOOGLE_TTL_SECONDS)


def _consumir_mfa_google_autorizado(session_token: Optional[str], username: str) -> bool:
    if not session_token:
        return False
    registro = MFA_GOOGLE_AUTH.pop(session_token, None)
    if not registro:
        return False
    autorizado_para, expira_em = registro
    return autorizado_para == username and expira_em > time.time()


def _limpar_mfa_pendente() -> None:
    agora = time.time()
    for username, (_, expira_em) in list(MFA_PENDING.items()):
        if expira_em <= agora:
            MFA_PENDING.pop(username, None)


def gerar_qr_data_uri(uri: str) -> Optional[str]:
    """Gera o QR Code localmente (SVG data URI), sem enviar o segredo a
    serviços externos de geração de imagem."""
    try:
        return segno.make(uri, error="m").svg_data_uri(scale=5)
    except (ValueError, TypeError):
        return None


def _mask_api_key(api_key: Optional[str]) -> Optional[str]:
    """Mascara a chave de API na resposta (nunca devolve a chave completa)."""
    if not api_key:
        return None
    return ("••••" + api_key[-4:]) if len(api_key) > 4 else "••••"


def _get_user(db: Session, username: str) -> User:
    user = get_user_by_username(db, username)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return user


@router.get("", response_model=UserProfileResponse)
def get_profile(
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Retorna os dados do perfil do usuário logado."""
    user = _get_user(db, username)
    return UserProfileResponse(
        username=user.username,
        name=user.name,
        email=user.email,
        ai_provider=user.ai_provider,
        api_key=_mask_api_key(user.api_key),
    )


@router.put("", response_model=UserProfileResponse)
def update_profile(
    req: UpdateProfileRequest,
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Atualiza nome e email do usuário."""
    user = _get_user(db, username)
    if req.name is not None:
        user.name = req.name.strip() if req.name.strip() else None
    if req.email is not None:
        user.email = req.email.strip() if req.email.strip() else None
    db.commit()
    db.refresh(user)
    return UserProfileResponse(
        username=user.username,
        name=user.name,
        email=user.email,
        ai_provider=user.ai_provider,
        api_key=_mask_api_key(user.api_key),
    )


@router.put("/password")
def update_password(
    req: UpdatePasswordRequest,
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Altera a senha do usuário."""
    user = _get_user(db, username)

    # Verifica senha atual
    if not bcrypt.checkpw(req.current_password.encode("utf-8"), user.password_hash.encode("utf-8")):
        raise HTTPException(status_code=400, detail="Senha atual incorreta.")

    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="A nova senha deve ter no mínimo 8 caracteres.")

    user.password_hash = _hash_password(req.new_password)
    db.commit()
    return {"success": True, "message": "Senha atualizada com sucesso."}


@router.post("/mfa/reset")
def reset_mfa(
    req: MfaResetRequest,
    session_token: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Gera um novo segredo TOTP pendente para o usuário logado.

    Exige a senha atual ou uma autorização recente via Google (vinculada à
    sessão) e não altera o 2FA ativo até que o código do novo autenticador
    seja confirmado em POST /mfa/confirm.
    """
    from app.main import _verificar_limite_taxa  # import local evita ciclo

    _verificar_limite_taxa(f"mfa_reset:{username}", 5, 900)
    user = _get_user(db, username)

    autorizado_google = bool(req.via_google) and _consumir_mfa_google_autorizado(
        session_token, username
    )
    if not autorizado_google:
        if not req.password:
            raise HTTPException(
                status_code=400,
                detail="Informe a senha atual ou autorize com sua conta Google.",
            )
        if not bcrypt.checkpw(req.password.encode("utf-8"), user.password_hash.encode("utf-8")):
            raise HTTPException(status_code=400, detail="Senha atual incorreta.")

    _limpar_mfa_pendente()
    secret = pyotp.random_base32()
    totp_uri = pyotp.TOTP(secret).provisioning_uri(
        name=user.username, issuer_name="FinControl"
    )
    MFA_PENDING[username] = (secret, time.time() + MFA_PENDING_TTL_SECONDS)

    return {
        "totp_secret": secret,
        "totp_uri": totp_uri,
        "qr_data_uri": gerar_qr_data_uri(totp_uri),
        "expires_in": MFA_PENDING_TTL_SECONDS,
    }


@router.post("/mfa/cancel")
def cancel_mfa(
    username: str = Depends(verificar_autenticacao),
):
    """Descarta uma configuração de 2FA pendente (ex.: usuário cancelou)."""
    MFA_PENDING.pop(username, None)
    return {"success": True, "message": "Configuração de 2FA cancelada."}


@router.post("/mfa/confirm")
def confirm_mfa(
    req: MfaConfirmRequest,
    session_token: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Ativa o novo 2FA depois de validar um código do novo autenticador."""
    from app.main import _verificar_limite_taxa  # import local evita ciclo

    _verificar_limite_taxa(f"mfa_confirm:{username}", 10, 900)
    _limpar_mfa_pendente()
    pendente = MFA_PENDING.get(username)
    if not pendente:
        raise HTTPException(
            status_code=400,
            detail="Nenhum novo 2FA pendente. Gere um novo QR Code.",
        )

    secret, _ = pendente
    code = (req.code or "").strip()
    if len(code) != 6 or not code.isdigit():
        raise HTTPException(
            status_code=400,
            detail="Informe o código de 6 dígitos do novo autenticador.",
        )

    if not pyotp.TOTP(secret).verify(code, valid_window=1):
        raise HTTPException(
            status_code=400,
            detail="Código inválido. Confira o novo autenticador e tente novamente.",
        )

    user = _get_user(db, username)
    user.totp_secret = secret
    db.commit()
    MFA_PENDING.pop(username, None)

    # Invalida outras sessões do usuário (mantém apenas a sessão atual),
    # limitando o impacto de uma sessão eventualmente comprometida.
    removidas = 0
    for token in list(ACTIVE_SESSIONS.keys()):
        sessao = ACTIVE_SESSIONS.get(token)
        if sessao and sessao[0] == username and token != session_token:
            ACTIVE_SESSIONS.pop(token, None)
            removidas += 1

    return {
        "success": True,
        "message": "Novo 2FA ativado com sucesso.",
        "sessions_invalidated": removidas,
    }


@router.put("/ai-config", response_model=UserProfileResponse)
def update_ai_config(
    req: UpdateAiConfigRequest,
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Atualiza provedor de IA e chave de API."""
    valid_providers = ["openai", "anthropic", "gemini", "deepseek", None]
    provider = req.ai_provider.lower().strip() if req.ai_provider else None

    if provider and provider not in valid_providers:
        raise HTTPException(
            status_code=400,
            detail=f"Provedor inválido. Use: {', '.join(v for v in valid_providers if v)}",
        )

    user = _get_user(db, username)
    user.ai_provider = provider
    # api_key omitida (None) = mantém a chave atual; string vazia = remove
    if req.api_key is not None:
        user.api_key = req.api_key.strip() if req.api_key.strip() else None
    db.commit()
    db.refresh(user)
    return UserProfileResponse(
        username=user.username,
        name=user.name,
        email=user.email,
        ai_provider=user.ai_provider,
        api_key=_mask_api_key(user.api_key),
    )


@router.delete("")
def delete_account(
    response: Response,
    session_token: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
    username: str = Depends(verificar_autenticacao),
):
    """Exclui permanentemente a conta do usuário e todos os seus dados."""
    user = _get_user(db, username)

    # Remove dados do usuário em ordem (filhos -> pai)
    db.query(FinancialInsight).filter(FinancialInsight.owner_id == user.id).delete()
    db.query(InvestmentInsight).filter(InvestmentInsight.owner_id == user.id).delete()
    db.query(InvestmentTransaction).filter(InvestmentTransaction.owner_id == user.id).delete()
    db.query(InvestmentAsset).filter(InvestmentAsset.owner_id == user.id).delete()
    db.query(InvestmentHistory).filter(InvestmentHistory.owner_id == user.id).delete()
    db.query(InvestmentMetric).filter(InvestmentMetric.owner_id == user.id).delete()
    db.query(Transacao).filter(Transacao.owner_id == user.id).delete()
    db.query(Categoria).filter(Categoria.owner_id == user.id).delete()
    # Tipos são compartilhados entre usuários, não excluímos
    db.delete(user)
    db.commit()

    # Invalida a sessão e remove o cookie (HttpOnly não é apagável via JS)
    encerrar_sessao(session_token)
    response.delete_cookie("session_token", path="/")

    return {"success": True, "message": "Conta excluída permanentemente."}
