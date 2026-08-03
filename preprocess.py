# -*- coding: utf-8 -*-
"""
预处理脚本 v3：把 pictures/ 下的 JPG 特工图转成「透明背景 + 自动裁剪」的 PNG。

v3 核心改进（白边辅助抠图）：
素材每张特工角色周围都有一圈完整的白色描边（VALORANT 卡面风格），它天然是
「角色 ↔ 背景」的分界线。v3 把它当作【背景蔓延的围栏】：
  - 洪水填充从图片四边向内蔓延删背景时，遇到白色描边即止步 → 白边内部的角色
    被围栏保护，即使角色某些区域颜色接近背景色（如幽影的深色服装）也不会被误删。
  - 背景填完后再把紧贴背景的白描边环剥掉（角色内部真正的白，如白发高光，因
    离背景较远而保留）。
  - 对没有完整白描边的特工（个别），退化为普通洪水填充，效果不劣化。

流程：
  1) 边界环直方图取背景键色
  2) 白边围栏 + 洪水填充删背景
  3) 剥离紧贴背景的白描边环
  4) 裁剪到角色包围盒（含重叠碎片吸收）

生成 *_cut.png 并打印新的特工清单（含主题色），供 jett-plugin.js 使用。
用法：python preprocess.py
"""
import os
from collections import deque
from PIL import Image

T_FILL = 72      # 洪水填充阈值：与键色距离 < 此值视为背景，可从边缘蔓延（保守，避免误删角色）
WHITE_T = 195    # 白色像素判定：永不参与背景蔓延（局部围栏），白边/白发保留
PAD = 4
SRC = 'pictures'

META = {
    'KO.jpg':            ('ko', 'KO'),
    '不死鸟phoenix.jpg': ('phoenix', '不死鸟'),
    '壹决iso.jpg':       ('iso', '壹决'),
    '夜露yoru.jpg':      ('yoru', '夜露'),
    '奇乐killjoy.jpg':   ('killjoy', '奇乐'),
    '尚博勒chamber.jpg': ('chamber', '尚博勒'),
    '幽影omen.jpg':      ('omen', '幽影'),
    '捷风jett.jpg':      ('jett', '捷风'),
    '斯凯skye.jpg':      ('sky', '斯凯'),
    '星礈astra.jpg':     ('astra', '星礈'),
    '暮蝶clove.jpg':     ('clove', '暮蝶'),
    '海神harbor.jpg':    ('harbor', '海神'),
    '炼狱brimstone.jpg': ('brimstone', '炼狱'),
    '猎枭sova.jpg':      ('sova', '猎枭'),
    '盖可gekko.jpg':     ('gekko', '盖可'),
    '芮娜reyna.jpg':     ('reyna', '芮娜'),
    '蝰蛇viper.jpg':     ('viper', '蝰蛇'),
    '贤者sage.jpg':      ('sage', '贤者'),
    '钢索deadlock.jpg':  ('deadlock', '钢索'),
    '铁壁breach.jpg':    ('breach', '铁壁'),
    '零cypher.jpg':      ('cypher', '零'),
    '雷兹raze.jpg':      ('raze', '雷兹'),
    '霓虹neon.jpg':      ('neon', '霓虹'),
    '黑梦fade.jpg':      ('fade', '黑梦'),
}


def dist2(rgb, key):
    r, g, b = rgb[0], rgb[1], rgb[2]
    kr, kg, kb = key
    return (r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2


def is_white(rgb):
    return rgb[0] > WHITE_T and rgb[1] > WHITE_T and rgb[2] > WHITE_T


def border_key_color(w, h, px):
    """边界环直方图：统计最外 2 圈像素颜色，取桶内像素最多的主色作为键色。"""
    from collections import defaultdict
    hist = defaultdict(lambda: [0, 0, 0, 0])
    seen = set()
    for y in range(h):
        for x in (0, 1, w - 2, w - 1):
            if 0 <= x < w:
                seen.add((x, y))
    for x in range(w):
        for y in (0, 1, h - 2, h - 1):
            if 0 <= y < h:
                seen.add((x, y))
    for (x, y) in seen:
        r, g, b = px[x, y][:3]
        bk = (r // 16, g // 16, b // 16)
        hh = hist[bk]
        hh[0] += 1
        hh[1] += r; hh[2] += g; hh[3] += b
    best = max(hist.values(), key=lambda v: v[0])
    return (best[1] // best[0], best[2] // best[0], best[3] // best[0])


def flood_fill_bg(w, h, key, px):
    """
    白边围栏 + 洪水填充删背景。返回被判定为背景的像素集合（bool 二维表）。
    从四边蔓延：只蔓延「非白色且颜色接近背景键色」的像素。
    关键：把白色描边【膨胀 4px】当作屏障（barrier）。白描边本身有细小缺口
    （暮蝶/奇乐等），膨胀能焊住缺口，防止背景从缺口漏进角色内部把头发/身体
    啃出洞。白色与膨胀区内的像素一律不删除、不参与蔓延。
    """
    # 白色描边
    white = [[px[x, y][0] > WHITE_T and px[x, y][1] > WHITE_T and px[x, y][2] > WHITE_T for x in range(w)] for y in range(h)]
    # 膨胀 4px 作屏障
    barrier = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if white[y][x]:
                for dy in range(-4, 5):
                    ny = y + dy
                    if not (0 <= ny < h):
                        continue
                    for dx in range(-4, 5):
                        nx = x + dx
                        if 0 <= nx < w:
                            barrier[ny][nx] = True

    T2 = T_FILL * T_FILL * 3
    filled = [[False] * w for _ in range(h)]
    dq = deque()
    for y in range(h):
        for x in (0, w - 1):
            if not filled[y][x] and not barrier[y][x] and dist2(px[x, y], key) < T2:
                filled[y][x] = True
                dq.append((x, y))
    for x in range(w):
        for y in (0, h - 1):
            if not filled[y][x] and not barrier[y][x] and dist2(px[x, y], key) < T2:
                filled[y][x] = True
                dq.append((x, y))
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not filled[ny][nx] \
                    and not barrier[ny][nx] and dist2(px[nx, ny], key) < T2:
                filled[ny][nx] = True
                dq.append((nx, ny))
    return filled


def strip_white_ring(w, h, px, bg):
    """
    （保留白边版）此函数不再剥离白描边环：白边作为「前景围栏」的一部分随角色保留。
    仅做「背景膨胀一小圈并清除紧贴背景的白色外缘」——这只处理真正的半透明白边
    背景抗锯齿，不动白描边本体。
    """
    # 背景膨胀 1 圈，把紧贴背景、且几乎纯白(>240)的像素并入背景（抗锯齿过渡）
    dilate = [[bg[y][x] for x in range(w)] for y in range(h)]
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                continue
            if not (px[x, y][0] > 240 and px[x, y][1] > 240 and px[x, y][2] > 240):
                continue
            for dy in (-1, 0, 1):
                ny = y + dy
                if not (0 <= ny < h):
                    continue
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w and bg[ny][nx]:
                        dilate[y][x] = True
                        break
                if dilate[y][x]:
                    break
    for y in range(h):
        for x in range(w):
            if dilate[y][x]:
                bg[y][x] = True
    return bg


def merge_bbox(w, h, px, keep):
    """对保留区域做连通域，返回「主体 + 吸收重叠碎片」后的包围盒。"""
    vis = [[False] * w for _ in range(h)]
    comps = []
    for sy in range(h):
        for sx in range(w):
            if not keep[sy][sx] or vis[sy][sx]:
                continue
            st = [(sx, sy)]
            vis[sy][sx] = True
            size = 0
            minx = miny = w
            maxx = maxy = -1
            while st:
                x, y = st.pop()
                size += 1
                minx = min(minx, x); maxx = max(maxx, x)
                miny = min(miny, y); maxy = max(maxy, y)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and keep[ny][nx] and not vis[ny][nx]:
                        vis[ny][nx] = True
                        st.append((nx, ny))
            comps.append((size, minx, miny, maxx, maxy))
    if not comps:
        return 0, 0, 0, 0
    comps.sort(key=lambda c: -c[0])
    _, ux1, uy1, ux2, uy2 = comps[0]
    rest = comps[1:]
    merged = True
    while merged and rest:
        merged = False
        keep2 = []
        for b in rest:
            _, minx, miny, maxx, maxy = b
            if minx <= ux2 and maxx >= ux1 and miny <= uy2 and maxy >= uy1:
                ux1 = min(ux1, minx); uy1 = min(uy1, miny)
                ux2 = max(ux2, maxx); uy2 = max(uy2, maxy)
                merged = True
            else:
                keep2.append(b)
        rest = keep2
    return ux1, uy1, ux2, uy2


def fill_holes(w, h, pr, src_px):
    """
    填充内部孔洞：把「不接触图片边缘」的透明像素重新填回不透明。
    抠图后角色内部可能出现孤立透明像素（单像素洞/细缝），视觉上像被抠出白点
    黑点。这里通过透明区域连通域分析：能连到图片边缘的是背景，保留透明；
    完全被角色包围的内部孔洞一律填充（颜色取原图该位置的像素）。
    """
    trans = [[pr[x, y][3] <= 10 for x in range(w)] for y in range(h)]
    vis = [[False] * w for _ in range(h)]
    for sy in range(h):
        for sx in range(w):
            if not trans[sy][sx] or vis[sy][sx]:
                continue
            dq = deque([(sx, sy)])
            vis[sy][sx] = True
            comp = []
            touches_edge = False
            while dq:
                x, y = dq.popleft()
                comp.append((x, y))
                if x == 0 or y == 0 or x == w - 1 or y == h - 1:
                    touches_edge = True
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and trans[ny][nx] and not vis[ny][nx]:
                        vis[ny][nx] = True
                        dq.append((nx, ny))
            if not touches_edge:
                # 内部孔洞 → 用原图颜色填回不透明
                for (x, y) in comp:
                    r, g, b = src_px[x, y][:3]
                    pr[x, y] = (r, g, b, 255)


def remove_watermark(w, h, key, px):
    """
    清理「颜色接近背景色、但独立成岛」的水印残留。
    背景 flood-fill 后，角落水印（如贤者左上角的浅青色字）因颜色偏离背景键色
    而未被删除，形成孤立小岛。这里把「颜色接近背景色 + 通过非白色像素连到图片
    边缘」的像素统一删除：以背景色为种子，从四边蔓延，只蔓延颜色接近背景的
    像素（角色被白色描边/本体颜色隔断，不会蔓延到）。
    """
    T2 = T_FILL * T_FILL * 3
    marked = [[False] * w for _ in range(h)]
    dq = deque()
    for y in range(h):
        for x in (0, w - 1):
            if not marked[y][x] and dist2(px[x, y], key) < T2:
                marked[y][x] = True
                dq.append((x, y))
    for x in range(w):
        for y in (0, h - 1):
            if not marked[y][x] and dist2(px[x, y], key) < T2:
                marked[y][x] = True
                dq.append((x, y))
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not marked[ny][nx] and dist2(px[nx, ny], key) < T2:
                marked[ny][nx] = True
                dq.append((nx, ny))
    return marked


def remove_top_watermark(w, h, key, px):
    """
    清理「紧贴顶部边缘」的水印文字（如贤者左上角浅色字）。
    水印像素颜色偏离背景键色、且在 flood-fill 时被当作背景外侧而保留。
    这里从顶行向下 flood-fill，只蔓延「连到顶部边缘 + 颜色接近背景色」的像素
    （水印文字正是如此）。角色主体被白色描边/本体颜色隔断，不会被蔓延到。
    """
    T2 = T_FILL * T_FILL * 3
    marked = [[False] * w for _ in range(h)]
    dq = deque()
    # 顶部一行作为种子
    for x in range(w):
        if not marked[0][x] and dist2(px[x, 0], key) < T2:
            marked[0][x] = True
            dq.append((x, 0))
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not marked[ny][nx] and dist2(px[nx, ny], key) < T2:
                marked[ny][nx] = True
                dq.append((nx, ny))
    return marked


def keep_main_component(w, h, pr, absorb=True):
    """
    只保留「最大连通域」，删掉其余孤立小块。
    用途：清除角落水印文字等独立小岛（如贤者左上角水印，是 20 像素左右、
    紧贴顶部边缘、与角色不连通的碎片）。角色主体是最大连通域，会被保留；
    若角色本身被分割成多块（如幽影头/身分离），且这些块与最大块在包围盒
    投影上重叠，则一并保留（absorb=True）。
    """
    # 标记不透明像素
    vis = [[False] * w for _ in range(h)]
    comps = []  # (size, pixel_list)
    for sy in range(h):
        for sx in range(w):
            if pr[sx, sy][3] <= 10 or vis[sy][sx]:
                continue
            dq = deque([(sx, sy)])
            vis[sy][sx] = True
            size = 0
            minx = miny = w
            maxx = maxy = -1
            pxlist = []
            while dq:
                x, y = dq.popleft()
                size += 1
                pxlist.append((x, y))
                minx = min(minx, x); maxx = max(maxx, x)
                miny = min(miny, y); maxy = max(maxy, y)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and pr[nx, ny][3] > 10 and not vis[ny][nx]:
                        vis[ny][nx] = True
                        dq.append((nx, ny))
            comps.append({'size': size, 'px': pxlist, 'minx': minx, 'miny': miny, 'maxx': maxx, 'maxy': maxy})
    if not comps:
        return
    comps.sort(key=lambda c: -c['size'])
    main = comps[0]
    ux1, uy1, ux2, uy2 = main['minx'], main['miny'], main['maxx'], main['maxy']
    rest = comps[1:]
    # 先吸收与主包围盒重叠的块（角色被分割的碎片）。
    # 面积过小的块（< 主体 1.5%）视为水印/噪点小岛，直接删除；
    # 其余与主体投影重叠的块视为角色碎片，保留。
    main_area = main['size']
    keep_comp = [main]
    if absorb:
        merged = True
        while merged and rest:
            merged = False
            keep2 = []
            for c in rest:
                # 过小的块 = 水印/噪点（如贤者左上角水印，约 200px，主体 9万）
                if c['size'] < main_area * 0.015:
                    continue
                overlap = (c['minx'] <= ux2 and c['maxx'] >= ux1 and
                           c['miny'] <= uy2 and c['maxy'] >= uy1)
                if overlap:
                    ux1 = min(ux1, c['minx']); uy1 = min(uy1, c['miny'])
                    ux2 = max(ux2, c['maxx']); uy2 = max(uy2, c['maxy'])
                    keep_comp.append(c)
                    merged = True
                else:
                    keep2.append(c)
            rest = keep2
    # 删除未保留块的像素
    keep_set = set()
    for c in keep_comp:
        for (x, y) in c['px']:
            keep_set.add((x, y))
    for y in range(h):
        for x in range(w):
            if pr[x, y][3] > 10 and (x, y) not in keep_set:
                pr[x, y] = (0, 0, 0, 0)


def remove_bgcolor_islands(w, h, key, pr):
    """
    清除「背景色小岛」：水印/装饰被删后，露出被其遮挡的纯背景色像素，它们颜色
    接近背景键色、又与透明边缘连通，却被当成角色保留。从透明像素边缘向不透明
    区域蔓延，删除所有「与透明连通 + 颜色接近背景色」的像素（角色本体颜色
    偏离背景，不会被删）。
    """
    T2 = T_FILL * T_FILL * 3
    # 从每个不透明像素出发：若其邻域有透明像素且颜色接近背景 → 标记删除，并蔓延
    marked = [[False] * w for _ in range(h)]
    dq = deque()
    for y in range(h):
        for x in range(w):
            if pr[x, y][3] <= 10:
                continue
            if dist2(pr[x, y], key) < T2:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and pr[nx, ny][3] <= 10:
                        marked[y][x] = True
                        dq.append((x, y))
                        break
    while dq:
        x, y = dq.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not marked[ny][nx] \
                    and pr[nx, ny][3] > 10 and dist2(pr[nx, ny], key) < T2:
                marked[ny][nx] = True
                dq.append((nx, ny))
    # 删除标记像素
    for y in range(h):
        for x in range(w):
            if marked[y][x]:
                pr[x, y] = (0, 0, 0, 0)


def main():
    entries = []
    for fname in sorted(os.listdir(SRC)):
        if not fname.endswith('.jpg'):
            continue
        if fname not in META:
            print('跳过（未登记）：', fname)
            continue
        hid, hname = META[fname]
        path = os.path.join(SRC, fname)
        im = Image.open(path).convert('RGB')
        w, h = im.size
        px = im.load()
        key = border_key_color(w, h, px)

        # 1) 白边围栏 + 洪水填充删背景（白边挡住蔓延，圈内角色+白边全保留）
        bg = flood_fill_bg(w, h, key, px)

        # 2) 仅清除紧贴背景的半透明白色外缘（不伤白描边本体）
        strip_white_ring(w, h, px, bg)

        # 2.5) 清理独立水印岛（旧方案，保留备用）
        # 见下方步骤 6.5 的「保留最大连通域」——那是当前生效的水印清理。

        # 3) 保留区域 = 非背景像素（白边围栏内一律保留）
        keep = [[not bg[y][x] for x in range(w)] for y in range(h)]

        # 4) 裁剪包围盒
        ux1, uy1, ux2, uy2 = merge_bbox(w, h, px, keep)
        cx = max(0, ux1 - PAD); cy = max(0, uy1 - PAD)
        cw = min(w - cx, ux2 - ux1 + 1 + PAD * 2)
        ch = min(h - cy, uy2 - uy1 + 1 + PAD * 2)

        # 5) 写出透明图（白边保留）
        rgba = im.convert('RGBA')
        pr = rgba.load()
        removed = 0
        for y in range(h):
            for x in range(w):
                if bg[y][x]:
                    pr[x, y] = (0, 0, 0, 0)
                    removed += 1

        # 6) 填充内部孔洞：角色内部被误抠的孤立透明像素用原图颜色填回
        fill_holes(w, h, pr, px)

        # 6.5) 保留最大连通域：清除独立水印岛（如贤者左上角水印碎片）
        keep_main_component(w, h, pr, absorb=True)

        # （已回退）6.6) remove_bgcolor_islands —— 会误删暮蝶/奇乐等白色服装特工，
        #       其「从透明边缘蔓延删背景色」逻辑过度。贤者水印由 keep_main_component 处理。

        outname = os.path.join(SRC, fname[:-4] + '-cut.png')
        rgba.crop((cx, cy, cx + cw, cy + ch)).save(outname)
        entries.append((hid, hname, fname[:-4] + '-cut.png', [key[0], key[1], key[2]], (cw, ch)))
        print('生成 %-28s %dx%d  删除背景像素 %d' % (outname, cw, ch, removed))

    print('\n--- 新的特工清单（可直接替换 jett-plugin.js 中的 HEROES）---')
    for hid, hname, src, color, size in sorted(entries, key=lambda e: e[0]):
        print("    { id: '%s', name: '%s', src: 'pictures/%s', color: [%d, %d, %d] },  // %dx%d" %
              (hid, hname, src, color[0], color[1], color[2], size[0], size[1]))


if __name__ == '__main__':
    main()
