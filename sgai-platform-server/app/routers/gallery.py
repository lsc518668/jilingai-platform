"""提示词广场路由"""
from fastapi import APIRouter
from ..models.common import ApiResponse

router = APIRouter(prefix="/api/gallery", tags=["提示词广场"])

BASE = "https://feishuzhuanyong168.oss-cn-beijing.aliyuncs.com"

GALLERY_DATA = [
    {"id": "g1",  "src": f"{BASE}/uploads/tenant_6/202605/69f5eb3ed478a_1777724222.png", "tag": "图片生成", "title": "案例189：剑侠", "isVideo": False, "usageCount": 54, "modelTag": "Image-2", "fullPrompt": "用这1张参考图，主要是用图1的形象，生成极灵AI——剑指天涯...", "refImages": [{"src": f"{BASE}/uploads/tenant_6/202605/69f5ea132ecf4_1777723923.png", "label": "参考图"}], "bottomTags": ["商业创作","创意广告","产品展示","海报","武侠","抖音","小红书"]},
    {"id": "g2",  "src": f"{BASE}/uploads/tenant_6/202604/69f040cf01e14_1777352911.png", "tag": "图片生成", "title": "个人色彩分析报告", "usageCount": 32, "modelTag": "Image-2", "refImages": [], "bottomTags": ["个人形象","色彩分析","时尚","小红书"]},
    {"id": "g3",  "src": f"{BASE}/uploads/prompt_template/202605/69f5c37336b02_1777714035.png", "tag": "视频生成", "title": "案例182：今日运势穿搭", "usageCount": 128, "modelTag": "可灵", "refImages": [], "bottomTags": ["穿搭","时尚","运势","短视频","抖音"]},
    {"id": "g4",  "src": f"{BASE}/uploads/tenant_6/202605/69f7fa6518666_1777859173.png", "tag": "创意视频", "title": "职场短剧", "isVideo": True, "usageCount": 89, "modelTag": "即梦2.0", "refImages": [], "bottomTags": ["职场","短剧","创意","抖音","剧情"]},
    {"id": "g5",  "src": f"{BASE}/uploads/tenant_6/202605/6a004b2f32c00_1778404143.png", "tag": "图片生成", "title": "案例190：唐僧", "usageCount": 67, "modelTag": "Image-2", "refImages": [], "bottomTags": ["角色设计","西游","古典","创意"]},
    {"id": "g6",  "src": f"{BASE}/uploads/prompt_template/202605/69f5c2c0ca3e5_1777713856.jpg", "tag": "智能作图", "title": "案例199：包装箱", "usageCount": 45, "modelTag": "Banana", "refImages": [], "bottomTags": ["包装设计","电商","产品展示","极简"]},
    {"id": "g7",  "src": f"{BASE}/uploads/prompt_template/202605/69f5c2ddae1b3_1777713885.png", "tag": "图片生成", "title": "案例198：带货换人", "usageCount": 93, "modelTag": "Image-2", "refImages": [], "bottomTags": ["带货","换人","电商","直播"]},
    {"id": "g8",  "src": f"{BASE}/uploads/prompt_template/202605/69f5c2b4186e6_1777713844.png", "tag": "图片生成", "title": "案例202：志明成都印象", "usageCount": 76, "modelTag": "Image-2", "refImages": [], "bottomTags": ["城市印象","成都","插画","文旅"]},
    {"id": "g9",  "src": f"{BASE}/uploads/tenant_6/202605/69f7f96b5f73e_1777858923.png", "tag": "创意视频", "title": "反人性萌宠", "isVideo": True, "usageCount": 156, "modelTag": "即梦2.0", "refImages": [], "bottomTags": ["萌宠","搞笑","创意","抖音","短视频"]},
    {"id": "g10", "src": f"{BASE}/uploads/prompt_template/202605/69f5c34a49fec_1777713994.png", "tag": "图片生成", "title": "案例188：九宫格美女", "usageCount": 112, "modelTag": "Image-2", "refImages": [], "bottomTags": ["写真","九宫格","美女","朋友圈","小红书"]},
    {"id": "g11", "src": f"{BASE}/uploads/admin/202605/6a02fb931ea1f_1778580371.png", "tag": "图片生成", "title": "淘宝详情图", "usageCount": 88, "modelTag": "Image-2", "refImages": [], "bottomTags": ["电商","淘宝","详情页","产品展示"]},
    {"id": "g12", "src": f"{BASE}/uploads/prompt_template/202605/69f5c36c9d071_1777714028.png", "tag": "图片生成", "title": "案例184：美女头像", "usageCount": 201, "modelTag": "Image-2", "refImages": [], "bottomTags": ["头像","美女","社交","写真"]},
    {"id": "g13", "src": f"{BASE}/uploads/tenant_6/202605/6a0053be31d81_1778406334.png", "tag": "图片生成", "title": "案例191：古风美人", "usageCount": 145, "modelTag": "Image-2", "refImages": [], "bottomTags": ["古风","美人","工笔画","传统","艺术"]},
    {"id": "g14", "src": f"{BASE}/uploads/prompt_template/202605/69f5c2ba3a30e_1777713850.png", "tag": "图片生成", "title": "案例197：产品展示", "usageCount": 63, "modelTag": "Image-2", "refImages": [], "bottomTags": ["产品展示","摄影","电商","品牌"]},
    {"id": "g15", "src": f"{BASE}/uploads/tenant_6/202605/69f5e8edc630b_1777723629.png", "tag": "图片生成", "title": "案例185：风景壁纸", "usageCount": 178, "modelTag": "Image-2", "refImages": [], "bottomTags": ["壁纸","风景","自然","高清"]},
    {"id": "g16", "src": f"{BASE}/uploads/prompt_template/202605/69f5c36fe4f64_1777714031.png", "tag": "图片生成", "title": "案例183：动漫角色", "usageCount": 234, "modelTag": "Image-2", "refImages": [], "bottomTags": ["动漫","二次元","角色设计","日系"]},
    {"id": "g17", "src": f"{BASE}/uploads/tenant_6/202605/69fee10dacc72_1778311437.png", "tag": "创意视频", "title": "萌宠合集", "isVideo": True, "usageCount": 198, "modelTag": "即梦2.0", "refImages": [], "bottomTags": ["萌宠","合集","可爱","抖音","视频"]},
    {"id": "g18", "src": f"{BASE}/uploads/tenant_6/202605/69fee047bee62_1778311239.png", "tag": "图片生成", "title": "案例186：城市夜景", "usageCount": 56, "modelTag": "Image-2", "refImages": [], "bottomTags": ["夜景","城市","赛博朋克","摄影"]},
    {"id": "g19", "src": f"{BASE}/uploads/prompt_template/202605/69f5c2e24d2ce_1777713890.png", "tag": "图片生成", "title": "案例201：美食摄影", "usageCount": 91, "modelTag": "Image-2", "refImages": [], "bottomTags": ["美食","摄影","餐饮","摆盘"]},
    {"id": "g20", "src": f"{BASE}/uploads/tenant_6/202605/69f5e8c073ed5_1777723584.png", "tag": "图片生成", "title": "案例187：时尚穿搭", "usageCount": 167, "modelTag": "Image-2", "refImages": [], "bottomTags": ["穿搭","时尚","博主","小红书"]},
    {"id": "g21", "src": f"{BASE}/uploads/tenant_6/202605/69f5e93e3dc10_1777723710.png", "tag": "图片生成", "title": "案例192：珠宝首饰", "usageCount": 72, "modelTag": "Image-2", "refImages": [], "bottomTags": ["珠宝","首饰","奢侈品","摄影"]},
    {"id": "g22", "src": f"{BASE}/uploads/tenant_6/202605/6a0049da5dbae_1778403802.png", "tag": "图片生成", "title": "案例193：家具展示", "usageCount": 48, "modelTag": "Image-2", "refImages": [], "bottomTags": ["家具","室内","电商","家居"]},
    {"id": "g23", "src": f"{BASE}/uploads/tenant_6/202605/6a0040bdec7ad_1778401469.png", "tag": "图片生成", "title": "案例194：汽车广告", "usageCount": 83, "modelTag": "Image-2", "refImages": [], "bottomTags": ["汽车","广告","商业","动感"]},
    {"id": "g24", "src": f"{BASE}/uploads/tenant_6/202605/69feebaea7cc2_1778314158.png", "tag": "图片生成", "title": "案例195：化妆品", "usageCount": 134, "modelTag": "Image-2", "refImages": [], "bottomTags": ["化妆品","美妆","品牌","小红书"]},
]


@router.get("/list")
async def gallery_list(tag: str = None, search: str = None, page: int = 1, pageSize: int = 20):
    data = GALLERY_DATA
    if tag and tag != "全部":
        tag_map = {"Image-2": "图片生成", "即梦2.0": "创意视频", "Grok视频": "视频生成", "Banana作图": "智能作图", "装修设计": "图片生成", "视频换人": "视频生成"}
        mapped = tag_map.get(tag, tag)
        data = [item for item in data if item["tag"] == mapped]
    if search:
        data = [item for item in data if search in item["title"] or search in item["tag"]]
    total = len(data)
    start = (page - 1) * pageSize
    items = data[start:start + pageSize]
    return ApiResponse(data={"list": items, "total": total, "page": page, "pageSize": pageSize})


@router.get("/detail/{item_id}")
async def gallery_detail(item_id: str):
    for item in GALLERY_DATA:
        if item["id"] == item_id:
            return ApiResponse(data=item)
    return ApiResponse(code=404, message="未找到")
