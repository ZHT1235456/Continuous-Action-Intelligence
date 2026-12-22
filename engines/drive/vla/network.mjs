// Small batch-one CPU inference kernels. Weights have been folded with
// batch-normalisation in eval mode and exported as little-endian float32.
export function weights(encoded){
  const bin=atob(encoded),buffer=new ArrayBuffer(bin.length),bytes=new Uint8Array(buffer)
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
  const f=new Float32Array(buffer)
  let position=0
  return {
    read(n){if(!Number.isInteger(n)||n<1||position+n>f.length)throw Error('Invalid model block')
      const part=f.subarray(position,position+n);position+=n;return part},
    end(){if(position!==f.length||!f.every(Number.isFinite))throw Error('Invalid network parameters')}
  }
}

export function dense(reader,inputs,outputs,relu=true){
  const a=reader.read(inputs*outputs),b=reader.read(outputs)
  const out=new Float32Array(outputs)
  return x=>{
    if(x.length!==inputs)throw Error('Feature shape mismatch')
    for(let y=0,j=0;y<outputs;y++){
      let t=b[y],i=0
      for(;i<=inputs-4;i+=4,j+=4)t+=a[j]*x[i]+a[j+1]*x[i+1]+a[j+2]*x[i+2]+a[j+3]*x[i+3]
      for(;i<inputs;i++,j++)t+=a[j]*x[i]
      out[y]=relu?Math.max(0,t):t
    }
    return out
  }
}

export function conv3(reader,width,height,channels,count,stride){
  if(count%8!==0)throw Error('Convolution expects eight-wide channel slices')
  const k=channels*9,src=reader.read(k*count),b=reader.read(count)
  const w=new Float32Array(src.length)
  for(let o=0,j=0;o<count;o+=8)
    for(let i=0;i<k;i++)for(let s=0;s<8;s++)w[j++]=src[i*count+o+s]
  // A precomputed zero-padded gather. Separable row runs avoid per-pixel allocations.
  const outW=Math.ceil(width/stride),outH=Math.ceil(height/stride),points=outH*outW
  const source=new Int32Array(points*9)
  for(let row=0,p=0;row<outH;row++)for(let col=0;col<outW;col++){
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const y=row*stride+dy,x=col*stride+dx
      source[p++]=(x<0||y<0||y>=height||x>=width)?-1:(y*width+x)*channels
    }
  }
  const patch=new Float32Array(k),out=new Float32Array(points*count)
  return x=>{
    if(x.length!==width*height*channels)throw Error('Image shape mismatch')
    let z=0,s=0
    for(let p=0;p<points;p++){
      let h=0
      for(let i=0;i<9;i++){
        let pos=source[s++]
        if(pos<0){for(let c=0;c<channels;c++)patch[h++]=0}
        else for(let c=0;c<channels;c++)patch[h++]=x[pos++]
      }
      for(let o=0,j=0;o<count;o+=8){
        let a0=b[o],a1=b[o+1],a2=b[o+2],a3=b[o+3],
          a4=b[o+4],a5=b[o+5],a6=b[o+6],a7=b[o+7]
        for(let t=0;t<k;t++,j+=8){
          const v=patch[t]
          a0+=v*w[j];a1+=v*w[j+1];a2+=v*w[j+2];a3+=v*w[j+3]
          a4+=v*w[j+4];a5+=v*w[j+5];a6+=v*w[j+6];a7+=v*w[j+7]
        }
        out[z++]=Math.max(0,a0);out[z++]=Math.max(0,a1)
        out[z++]=Math.max(0,a2);out[z++]=Math.max(0,a3)
        out[z++]=Math.max(0,a4);out[z++]=Math.max(0,a5)
        out[z++]=Math.max(0,a6);out[z++]=Math.max(0,a7)
      }
    }
    return out
  }
}
export const sigmoid=x=>1/(1+Math.exp(-x))

// PyTorch GRU gate order r,z,n. The recurrent bias of the new gate is
// inside the reset, not part of the input bias.
export function gru(reader,features,units){
  const wi=reader.read(3*units*features),wh=reader.read(3*units*units)
  const bi=reader.read(3*units),bh=reader.read(3*units)
  const gates=new Float32Array(3*units),h=new Float32Array(units)
  return sequence=>{
    h.fill(0)
    for(const x of sequence){
      if(x.length!==features)throw Error('Invalid GRU features')
      for(let row=0;row<3*units;row++){
        let a=bi[row],b=bh[row]
        for(let i=0;i<features;i++)a+=x[i]*wi[row*features+i]
        for(let j=0;j<units;j++)b+=h[j]*wh[row*units+j]
        gates[row]=row<2*units?sigmoid(a+b):Math.tanh(a+gates[row-2*units]*b)
      }
      for(let j=0;j<units;j++){
        const z=gates[j+units]
        h[j]=z*h[j]+(1-z)*gates[j+2*units]
      }
    }
    return h
  }
}
