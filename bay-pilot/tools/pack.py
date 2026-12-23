import zlib, struct, numpy as np
def png_bytes(path,data,width=2048):
    """store raw bytes as a valid 8-bit greyscale PNG (filter 0)"""
    data=bytes(data); n=len(data); h=max(1,(n+width-1)//width)
    buf=np.zeros((h,width+1),np.uint8); buf[:,1:]=np.frombuffer(data+b'\0'*(h*width-n),np.uint8).reshape(h,width)
    def ch(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    c=zlib.compressobj(9,zlib.DEFLATED,15,9); z=c.compress(buf.tobytes())+c.flush()
    out=b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',width,h,8,0,0,0,0))+ch(b'IDAT',z)+ch(b'IEND',b'')
    open(path,'wb').write(out); return len(out)
def height_planes(q):
    """uint16 grid -> 2-D predicted, zig-zagged residuals split into lo/hi planes"""
    q=q.astype(np.int32); p=np.zeros_like(q)
    p[0,1:]=q[0,:-1]; p[1:,0]=q[:-1,0]
    a=q[1:,:-1]; b=q[:-1,1:]; c=q[:-1,:-1]
    e=a+b-c; pa=np.abs(e-a); pb=np.abs(e-b); pc=np.abs(e-c)
    p[1:,1:]=np.where((pa<=pb)&(pa<=pc),a,np.where(pb<=pc,b,c))
    r=q-p; z=np.where(r>=0,2*r,-2*r-1).astype(np.uint32)
    assert z.max()<65536
    return np.concatenate([(z&255).astype(np.uint8).ravel(),(z>>8).astype(np.uint8).ravel()]).tobytes()
