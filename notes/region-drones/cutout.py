import cv2, numpy as np, sys
from PIL import Image
def cutout(src):
    im = cv2.imread(src, cv2.IMREAD_COLOR)
    h,w = im.shape[:2]
    # near-white mask
    mn = im.min(axis=2)
    white = (mn > 225).astype(np.uint8)
    # flood fill from borders over white-ish pixels
    ff = white.copy()
    mask = np.zeros((h+2,w+2), np.uint8)
    seeds = [(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(w//2,h-1),(0,h//2),(w-1,h//2)]
    bg = np.zeros((h,w), np.uint8)
    # connected components of white; keep those touching border
    n, lab = cv2.connectedComponents(white, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0,:],lab[-1,:],lab[:,0],lab[:,-1]])))
    border.discard(0)
    for b in border: bg[lab==b]=1
    fg = 1-bg
    # remove tiny specks
    n2, lab2, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    keep = np.zeros_like(fg)
    for i in range(1,n2):
        if stats[i, cv2.CC_STAT_AREA] > 200: keep[lab2==i]=1
    # alpha: soft edge using darkness near boundary
    alpha = keep.astype(np.float32)
    # anti-alias: for pixels within 1px of boundary, estimate coverage from luminance
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3))
    dil = cv2.dilate(keep,k); ero = cv2.erode(keep,k)
    edge = (dil-ero)>0
    lum = im.min(axis=2).astype(np.float32)
    cov = np.clip((250-lum)/(250-60),0,1)
    alpha[edge] = np.maximum(cov[edge], 0.0)*np.where(keep[edge]>0,1.0, np.clip(cov[edge]*1.0,0,1))
    # outside-edge pixels that are light gray: partial alpha
    out = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    out[:,:,3] = (alpha*255).astype(np.uint8)
    # decontaminate white fringe: unpremultiply against white for partial pixels
    a = alpha[...,None]
    rgb = im.astype(np.float32)
    part = (alpha>0.05)&(alpha<0.95)
    fixed = np.clip((rgb - 255*(1-a))/np.maximum(a,1e-3),0,255)
    rgb[part] = fixed[part]
    out[:,:,:3] = rgb.astype(np.uint8)
    return out
if __name__=='__main__':
    o = cutout(sys.argv[1]); cv2.imwrite(sys.argv[2], o)
