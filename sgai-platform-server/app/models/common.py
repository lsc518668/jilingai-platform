"""共享数据模型"""
from pydantic import BaseModel
from typing import Optional, Any


class ApiResponse(BaseModel):
    code: int = 0
    message: str = "success"
    data: Optional[Any] = None


class PaginationParams(BaseModel):
    page: int = 1
    pageSize: int = 20


class LoginRequest(BaseModel):
    username: str
    password: str


class CodeLoginRequest(BaseModel):
    phone: str
    code: str


class RechargeOrderRequest(BaseModel):
    packageId: int


class TaskQueryParams(BaseModel):
    tool: Optional[str] = None
    page: int = 1
    pageSize: int = 20


class AssetQueryParams(BaseModel):
    filter: Optional[str] = None
    folder: Optional[str] = None
    page: int = 1
    pageSize: int = 50


class GalleryQueryParams(BaseModel):
    tag: Optional[str] = None
    search: Optional[str] = None
    page: int = 1
    pageSize: int = 20


# Generate requests
class GenerateBase(BaseModel):
    prompt: Optional[str] = None
    count: int = 1


class KlingGenerate(GenerateBase):
    ratio: str = "16:9"
    mode: str = "标准"
    duration: str = "5s"
    sound: bool = False


class JimengGenerate(GenerateBase):
    keyframeMode: bool = False
    ratio: str = "9:16"
    quality: str = "720P"
    duration: str = "5s"


class BananaGenerate(GenerateBase):
    model: str = "图片增强版"
    template: Optional[str] = None
    ratio: str = "1:1"


class GptImageGenerate(GenerateBase):
    ratio: str = "1:1"
    quality: str = "标准"


class WanxiangGenerate(BaseModel):
    swapType: str = "换脸"
    prompt: Optional[str] = None


class HotcopyGenerate(BaseModel):
    duration: str = "10s"


class VideoSalesGenerate(BaseModel):
    script: str = ""
    voice: str = "女声"
    speed: str = "正常"


class DesignGenerate(GenerateBase):
    roomType: str = "客厅"
    style: str = "现代"


class ProductNoteGenerate(BaseModel):
    productName: str = ""
    productLink: Optional[str] = None
    platform: str = "抖音"
    style: str = "种草"
    prompt: str = ""


class InpaintGenerate(GenerateBase):
    pass


class ImitateGenerate(GenerateBase):
    ratio: str = "1:1"


class HandholdGenerate(BaseModel):
    handType: str = "双手"
    prompt: Optional[str] = None
